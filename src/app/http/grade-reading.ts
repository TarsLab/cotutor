/**
 * 语文课本的课堂播放。已审单项可以单独安装，点读、预取和连读都要使用同一段原声。
 * 预制索引仍归家庭维护。合成的播放副本按内容寻址，换版本或撤下包不会改动家庭原件。
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { numberedPinyin, readTimes, type ReadText } from '../../chalk/index.ts';
import { cachedTimed, synthesizeTimed, type TtsOptions, type TtsResult } from '../../media/tts.ts';
import { readingFrames, independentFrames, listReadingHint } from '../../media/tts-reading.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { approvedClips, approvedTrack, audioDigest, storePlayback as store } from '../grade-audio.ts';
import { cachedTable, tableSpeech, TABLE_FRAME_BYTES as BYTES, TABLE_FRAME_MS as MS, type TableAudio } from './table-audio.ts';

type Playback = Omit<TableAudio, 'items'> & { items?: TableAudio['items'] };
const duration = (bytes: number) => bytes / BYTES * MS;
const id = (bytes: Buffer) => audioDigest(bytes).slice(0, 24);

/** 只匹配服务端核过的页、题、逐句原文和指定读音。两个空位是以前单独配音的讲法，留着才能对上已装的预制声音。 */
export function readingRequest(pages: number[], q: URLSearchParams, sentences: string[][], pronunciation: Record<string, string>) {
  return [pages, q.get('unit'), null, null, sentences, Object.entries(pronunciation).sort()];
}

/** 跟学的步骤、提问、点词。正文相同而读音不同的两版讲稿不能共用。 */
export function proseRequest(page: number, zone: string, line: string, text: string, pronunciation: Record<string, string>) {
  return [page, zone, line, text, Object.entries(pronunciation).sort()];
}

export async function approvedReading(ws: Pick<Workspace, 'root' | 'dirs'>, bookSha256: string | undefined,
  voice: string, pages: number[], q: URLSearchParams, sentences: string[][], pronunciation: Record<string, string>) {
  const track = await approvedTrack(ws, bookSha256, voice, 'read', readingRequest(pages, q, sentences, pronunciation),
    ({ times, turns }) => times.length === sentences.length && times.every((row, i) => row.length === sentences[i].length)
      && !turns?.some(t => !pages.includes(t.n)));
  if (!track) return track;
  const { times, turns, audio, end, file } = track;
  if (!times) return null;
  return { audio, end, times, file, ...(turns ? { turns } : {}) };
}

// 单字首尾各自有约 80ms 留白，额外补六帧静音，连读时留出看字形的时间。
const pause = Buffer.alloc(6 * BYTES);
for (let i = 0; i < pause.length; i += BYTES) pause.set([0xff, 0xf3, 0xe4, 0xc4], i);

/** 本机有可靠的整组校准时，替换已审字节，余下的片段和每个停顿均原样保留。 */
async function calibratedGroup(dir: string, base: TableAudio, clips: Map<number, Buffer>): Promise<TableAudio | null> {
  const original = await readFile(join(dir, base.audio + '.mp3')).catch(() => null);
  if (!original || id(original) !== base.audio) return null;
  const raw = readingFrames(original);
  if (!raw || !independentFrames(raw) || duration(raw.length) !== base.end) return null;
  const items = [], chunks: Buffer[] = [];
  let cursor = original.length - raw.length, offset = 0;
  for (const [i, prev] of base.items.entries()) {
    const gap = original.subarray(cursor, prev.offset);
    const bytes = clips.get(i) ?? original.subarray(prev.offset, prev.offset + prev.length);
    if (!clips.has(i) && id(bytes) !== prev.audio) return null;
    chunks.push(gap, bytes);
    offset += gap.length;
    items.push({ audio: await store(dir, bytes), length: bytes.length, end: duration(bytes.length), offset });
    offset += bytes.length;
    cursor = prev.offset + prev.length;
  }
  chunks.push(original.subarray(cursor));
  const bytes = Buffer.concat(chunks);
  if (bytes.equals(raw)) return base;
  return { audio: await store(dir, bytes), end: duration(bytes.length), times: [items.map(c => duration(c.offset))], items };
}

/** 没有整组校准时，只为未覆盖的连续区间取音。混合组不公布未经校准的单字边界。 */
async function assemble(dir: string, part: ReadText, voice: string, clips: Map<number, Buffer>, cached: boolean, opts: TtsOptions): Promise<Playback | null> {
  const chunks: Buffer[] = [], starts: number[] = [], items = [];
  let offset = 0;
  for (let i = 0; i < part.sents.length;) {
    if (i) { chunks.push(pause); offset += pause.length; }
    const approved = clips.get(i);
    if (approved) {
      starts.push(duration(offset));
      items.push({ audio: await store(dir, approved), offset, length: approved.length, end: duration(approved.length) });
      chunks.push(approved);
      offset += approved.length;
      i++;
      continue;
    }
    const first = i;
    while (i < part.sents.length && !clips.has(i)) i++;
    const run = { ...part, sents: part.sents.slice(first, i), readings: part.readings?.slice(first, i) };
    const say = tableSpeech(run, voice);
    if (!say) return null;
    const speech = cached ? await cachedTimed(say, dir) : await synthesizeTimed(say, opts);
    if (!speech?.file) return null;
    const bytes = readingFrames(await readFile(speech.file));
    if (!bytes) return null;
    const times = readTimes([run], speech.words).times[0];
    if (times.some(t => t < 0 || t >= duration(bytes.length))) return null;
    starts.push(...times.map((t, k) => duration(offset) + (k ? t : 0)));
    chunks.push(bytes);
    offset += bytes.length;
  }
  return { audio: await store(dir, Buffer.concat(chunks)), times: [starts], end: duration(offset),
    ...(items.length === part.sents.length ? { items } : {}) };
}

/** null 表示已审项不可用，不能退回旧音。undefined 才允许按课本合成。 */
export async function tableReading(ws: Pick<Workspace, 'root' | 'dirs'>, bookSha256: string | undefined, part: ReadText,
  voice: string, item: number | null, cached: boolean, opts: TtsOptions = { cacheDir: ws.dirs.tts }): Promise<Playback | null | undefined> {
  const dir = ws.dirs.tts;
  const local = async () => await cachedTable(part, voice, dir, item) ?? undefined;
  if (!part.list || !part.label || !bookSha256) return local();
  const words = part.sents.map((text, i) => [text, numberedPinyin(part.readings?.[i] ?? '') ?? '']);
  const clips = await approvedClips(ws.root, bookSha256, voice, part.list, part.label, words, item);
  if (clips === null) return null;
  if (!clips.size) return local();
  if (item !== null) {
    const bytes = clips.get(item)!;
    return { audio: await store(dir, bytes), times: [[0]], end: duration(bytes.length) };
  }
  const base = await cachedTable(part, voice, dir, null);
  if (base?.items) {
    const result = await calibratedGroup(dir, { ...base, items: base.items }, clips);
    if (result) return result;
  }
  return assemble(dir, part, voice, clips, cached, opts);
}

/** 认字栏和识字表共用整组原声。分块里的顿号常在换行处丢失，合成时从单字重新排。 */
export async function characterAudio(ws: Pick<Workspace, 'root' | 'dirs'>, bookSha256: string | undefined,
  voice: string, chars: string[], group?: ReadText, opts: TtsOptions = { cacheDir: ws.dirs.tts }): Promise<TtsResult> {
  if (group) {
    const table = await tableReading(ws, bookSha256, group, voice, null, false, opts);
    if (table === null) return { file: null, error: '已审录音不可用' };
    if (table) return { file: join(ws.dirs.tts, table.audio + '.mp3'), error: null };
  }
  const say = group && tableSpeech(group, voice);
  return synthesizeTimed(say ?? { text: chars.join('、'), voice, instruction: listReadingHint('识字表') }, opts);
}
