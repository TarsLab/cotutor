/**
 * 录像的声音:两边的声音摆成一条对齐墙钟的单声道(24k)。纯函数。
 *   孩子的块(16k)用到达时刻定位每次开麦,连续的声音按采样首尾相接,再升到 24k。
 *   老师的块照孩子端 A.play 的排法排:上一块放完或到达 + 60 毫秒,取晚的;flush(孩子插嘴、换段)那一刻还没放完的截掉,队列从头排。
 * 同时给出老师在出声的时段(录像里画「老师在说 / 轮到你」用)、孩子有声的时段(跳过空白时别把孩子说话剪掉)。
 */

import { rms } from '../../shared/wav.ts';

export const MIX_RATE = 24000;
/** 孩子的一块响过这个算有声(同 read-flow 的门限下限) */
const KID_VOICE = 0.015;
const KID_RATE = 16000;
/** 每块通常录 100 毫秒。没有开麦事件时,小于半块的到达偏差视为抖动。 */
const KID_JITTER_SAMPLES = KID_RATE * 0.05;
/** 孩子端排队的起步(A.play 里的 0.06 秒) */
const LEAD_MS = 60;

export interface Chunk { t: number; pcm: Buffer }
export interface KidChunk extends Chunk { newRun?: true }

const samplesOf = (pcm: Buffer): number => pcm.length >> 1;

/** 返回每块起点(16k 采样)。同路的块按录制顺序到达,网络可能把几块攒到同一刻才交过来。 */
function kidStarts(chunks: KidChunk[]): number[] {
  const starts = new Array<number>(chunks.length);
  let next = Infinity;
  for (let i = chunks.length - 1; i >= 0; i--) {
    // 从后往前摊开合批的声音:一块在到达时已录完,也一定在下一块之前录完。
    const end = Math.min(Math.round(chunks[i].t * KID_RATE / 1000), next);
    next = end - samplesOf(chunks[i].pcm);
    starts[i] = next;
  }
  let arrivalStart = starts[0];
  for (let i = 1; i < chunks.length; i++) {
    const prevLength = samplesOf(chunks[i - 1].pcm);
    const gap = starts[i] - (arrivalStart + prevLength);
    arrivalStart = starts[i];
    if (!chunks[i].newRun && gap < KID_JITTER_SAMPLES) starts[i] = starts[i - 1] + prevLength;
  }
  return starts;
}

/** 老师的块排成段:[开始, 结束, pcm],flush 截断;时间都是毫秒 */
export function scheduleTutor(chunks: Chunk[], flushes: number[]): { start: number; end: number; pcm: Buffer }[] {
  const evs: ({ k: 'c'; t: number; c: Chunk } | { k: 'f'; t: number })[] = [...chunks.map((c) => ({ k: 'c' as const, t: c.t, c })), ...flushes.map((t) => ({ k: 'f' as const, t }))];
  // 同一刻先 flush 再排新块(孩子端先清队列、再收到新回答)
  evs.sort((a, b) => a.t - b.t || (a.k === 'f' ? -1 : 1));
  const out: { start: number; end: number; pcm: Buffer }[] = [];
  let queueEnd = 0;
  for (const e of evs) {
    if (e.k === 'f') {
      for (let i = out.length - 1; i >= 0 && out[i].end > e.t; i--) {
        const seg = out[i];
        if (seg.start >= e.t) { out.splice(i, 1); continue; }
        const keep = Math.round(((e.t - seg.start) * MIX_RATE) / 1000);
        seg.pcm = seg.pcm.subarray(0, keep * 2);
        seg.end = e.t;
      }
      queueEnd = 0;
      continue;
    }
    const start = Math.max(e.t + LEAD_MS, queueEnd);
    const end = start + (samplesOf(e.c.pcm) * 1000) / MIX_RATE;
    out.push({ start, end, pcm: e.c.pcm });
    queueEnd = end;
  }
  return out;
}

/** 老师出声的时段:挨着的段(间隔不到 150 毫秒)并成一段 */
export function playingOf(segs: { start: number; end: number }[]): [number, number][] {
  const out: [number, number][] = [];
  for (const s of [...segs].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && s.start - last[1] < 150) last[1] = Math.max(last[1], s.end);
    else out.push([Math.round(s.start), Math.round(s.end)]);
  }
  return out.map(([a, b]) => [Math.round(a), Math.round(b)]);
}

/** 混出来的一条 + 老师出声的时段 + 孩子有声的时段 */
export interface Mixed { pcm: Buffer; playing: [number, number][]; kidVoice: [number, number][] }
interface MixInput { kid: KidChunk[]; tutor: Chunk[]; flushes: number[]; ms: number }

/** 分片混:每混这么多个采样(10 秒)让一下事件循环——通话中切段时就在混,不能卡住正在说的那一路 */
const SLICE_SAMPLES = MIX_RATE * 10;

/**
 * 两边混成一条(PCM16 单声道 24k,长到 ms 为止;挂断那一刻还没放完的老师的声音不要)。
 * 直接往 Int16 里加、加一次削一次顶(两边叠着才会削,和先加完再削只差一个最低位);不另开整段的 Float32(一个钟头就是 345 MB)。
 * 生成器:每混 SLICE_SAMPLES 个采样 yield 一次,mixCall 一口气跑完,mixCallSliced 每次 yield 让一下事件循环
 */
function* mixing(o: MixInput): Generator<void, Mixed> {
  const n = Math.max(0, Math.round((o.ms * MIX_RATE) / 1000));
  const pcm = Buffer.alloc(n * 2);
  let work = 0;
  const add = (j: number, v: number): void => {
    const s = pcm.readInt16LE(j * 2) + Math.round(v);
    pcm.writeInt16LE(s > 32767 ? 32767 : s < -32768 ? -32768 : s, j * 2);
  };
  const voiced: { start: number; end: number }[] = [];
  const kid = o.kid.filter((c) => samplesOf(c.pcm) > 0);
  const starts = kidStarts(kid);
  for (let p = 0; p < kid.length; p++) {
    const source = kid[p].pcm;
    const m = samplesOf(source), start = starts[p], end = start + m;
    const from = Math.max(0, Math.ceil(start * MIX_RATE / KID_RATE));
    const to = Math.min(n, Math.ceil(end * MIX_RATE / KID_RATE));
    // 块缝上的插值也取同一次采音的下一个样本。
    const continuous = starts[p + 1] === end && !kid[p + 1].newRun;
    const after = continuous ? kid[p + 1].pcm.readInt16LE(0) : source.readInt16LE((m - 1) * 2);
    for (let j = from; j < to; j++) {
      const x = (j * KID_RATE - start * MIX_RATE) / MIX_RATE;
      const i = Math.floor(x);
      const a = source.readInt16LE(i * 2);
      const b = i + 1 < m ? source.readInt16LE((i + 1) * 2) : after;
      add(j, a + (b - a) * (x - i));
    }
    if (to > from && rms(source) >= KID_VOICE) voiced.push({ start: from * 1000 / MIX_RATE, end: to * 1000 / MIX_RATE });
    work += m * MIX_RATE / KID_RATE;
    if (work >= SLICE_SAMPLES) { work = 0; yield; }
  }
  const segs = scheduleTutor(o.tutor, o.flushes).filter((s) => s.start < o.ms);
  for (const s of segs) {
    const base = Math.round((s.start * MIX_RATE) / 1000);
    const len = samplesOf(s.pcm);
    for (let k = 0; k < len; k++) { const j = base + k; if (j >= 0 && j < n) add(j, s.pcm.readInt16LE(k * 2)); }
    work += len;
    if (work >= SLICE_SAMPLES) { work = 0; yield; }
  }
  return { pcm, playing: playingOf(segs.map((s) => ({ start: s.start, end: Math.min(s.end, o.ms) }))), kidVoice: playingOf(voiced) };
}

/** 一口气混完(测试、短的) */
export function mixCall(o: MixInput): Mixed {
  const g = mixing(o);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** 分片混:结果同 mixCall,中间让出事件循环(通话里落录像走这个) */
export async function mixCallSliced(o: MixInput): Promise<Mixed> {
  const g = mixing(o);
  let r = g.next();
  while (!r.done) {
    await new Promise<void>((resolve) => setImmediate(resolve));
    r = g.next();
  }
  return r.value;
}
