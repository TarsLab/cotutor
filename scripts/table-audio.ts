/**
 * 字词表离线校准。按原声波形识别停顿，只在独立 MP3 帧之间切，不重新编码。
 * 2026-12-21 二上实测有把相邻单字连成词或漏字的录音，字数和声音段数对不上时不能猜错位从哪里开始。
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { MPEGDecoder } from 'mpg123-decoder';
import { cachedTable, tableIndex, tableSpeech, TABLE_FRAME_BYTES as BYTES, TABLE_FRAME_MS as FRAME_MS, type TableAudio } from '../src/app/http/table-audio.ts';
import type { ReadText } from '../src/chalk/index.ts';
import { readingFrames } from '../src/media/tts-reading.ts';
import { synthesizeTimed, type TtsOptions } from '../src/media/tts.ts';

const STEP = 5, SAMPLES = 24 * STEP;
type Decoder = Pick<MPEGDecoder, 'decode' | 'reset'>;
type Span = { from: number; to: number };

/** 连续低于 -48 dBFS 的 5ms 窗。词内的短停顿（如「可爱」）要合回原词。 */
export function speechSpans(pcm: Float32Array, words: boolean): Span[] {
  const spans: Span[] = [];
  const threshold = SAMPLES * 10 ** (-4.8);
  for (let i = 0; i + SAMPLES <= pcm.length; i += SAMPLES) {
    let energy = 0;
    for (let k = i; k < i + SAMPLES; k++) energy += pcm[k] ** 2;
    if (energy < threshold) continue;
    const t = i / 24, last = spans.at(-1);
    if (!last || t - last.to >= (words ? 240 : 150)) spans.push({ from: t, to: t + STEP });
    else last.to = t + STEP;
  }
  return spans;
}

/** 只接受每帧 main_data_begin 为零的 24k 单声道，切片才不依赖上一个字的数据。 */
async function decode(file: string, decoder: Decoder, words: boolean) {
  const mp3 = await readFile(file), frames = readingFrames(mp3);
  if (!frames) throw Error('录音格式不支持分帧');
  for (let i = 0; i < frames.length; i += BYTES) if (frames[i + 4]) throw Error('录音帧依赖前文');
  const decoded = decoder.decode(frames);
  await decoder.reset();
  if (decoded.errors.length || decoded.sampleRate !== 24000 || decoded.samplesDecoded !== frames.length / BYTES * FRAME_MS * 24)
    throw Error('解码长度和帧数不符');
  const spans = speechSpans(decoded.channelData[0], words);
  if (!spans.length) throw Error('整段静音');
  return { mp3, frames, spans };
}

const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex').slice(0, 24);
async function save(file: string, data: Buffer | string) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  await writeFile(tmp, data);
  await rename(tmp, file);
}

/** 校对记录按原声编号给出每段对应的印刷项数。连在一起的段全部换成逐项录音。 */
export function replacements(count: number, spans: Span[], review?: number[]): number[] {
  if (review && (review.length !== spans.length || review.some(n => !Number.isSafeInteger(n) || n < 1) ||
      review.reduce((a, b) => a + b, 0) !== count)) throw Error('校对记录和录音不符');
  if (!review && spans.length !== count) return Array(count).fill(-1);
  return spans.flatMap(({ from, to }, i) => {
    const n = review?.[i] ?? 1;
    return n > 1 || to - from < 180 ? Array(n).fill(-1) : [i];
  });
}

/** 先把每一项落到不可变音频，再发布整组索引。未补齐或校验没过时不暴露半组。 */
export async function prepareTable(part: ReadText, voice: string, opts: TtsOptions, decoder: Decoder,
  reviews: Record<string, number[]> = {}) {
  const dir = opts.cacheDir, say = tableSpeech(part, voice);
  if (!say) throw Error('缺少字词或读音');
  const hit = await cachedTable(part, voice, dir, null);
  if (hit && 'items' in hit && hit.items) {
    const complete = await Promise.all(hit.items.map(async clip => {
      const bytes = await readFile(join(dir, clip.audio + '.mp3')).catch(() => null);
      return bytes && hash(bytes) === clip.audio;
    }));
    if (complete.every(Boolean)) return { audio: hit.audio, reused: true, repaired: [] };
  }
  const original = await synthesizeTimed(say, opts);
  if (!original.file) throw Error(original.error ?? '整组录音失败');
  const id = basename(original.file, '.mp3'), words = part.list === '词语表';
  const source = await decode(original.file, decoder, words);
  const plan = replacements(part.sents.length, source.spans, reviews[id]);
  const chunks: Buffer[] = [], repaired: number[] = [], starts: number[] = [];
  const items: TableAudio['items'] = [];
  let length = 0;
  for (const [i, index] of plan.entries()) {
    let frames: Buffer, span: Span;
    if (index < 0) {
      const text = part.sents[i], py = say.pronunciation[text];
      // 2026-12-21 单独强制 a5 时返回了连续几个无关音节。用原字和轻声指令，并检查只发了一次声。
      const single = text === '啊' && py === 'a5'
        ? { text, voice, instruction: '只读这一个汉字“啊”，按课本的轻声 a 来读。像小学语文老师示范单字，发音清楚自然，只读一次，不加任何其他话。' }
        : { text, voice, instruction: say.instruction, pronunciation: py ? { [text]: py } : undefined };
      const take = await synthesizeTimed(single, opts);
      if (!take.file) throw Error(take.error ?? '单项录音失败');
      const one = await decode(take.file, decoder, words);
      if (one.spans.length !== 1 || one.spans[0].to - one.spans[0].from < 180 || (!words && one.spans[0].to - one.spans[0].from > 1400))
        throw Error('单项录音需要复听：' + text);
      frames = one.frames;
      span = one.spans[0];
      repaired.push(i);
    } else {
      // 连读在停顿中点拼接，保留原本的呼吸间隔。两侧都没换声时，拼回去逐字节等于原声。
      const { spans } = source;
      const boundary = (j: number) => Math.round((spans[j - 1].to + spans[j].from) / 2 / FRAME_MS);
      const first = index ? boundary(index) : 0;
      frames = source.frames.subarray(first * BYTES, index + 1 < spans.length ? boundary(index + 1) * BYTES : undefined);
      span = { from: spans[index].from - first * FRAME_MS, to: spans[index].to - first * FRAME_MS };
    }
    // 点读与高亮共用发音前约 80ms 的整帧起点，韵尾后也留几帧。保留音频自身的首尾边界。
    const from = Math.max(0, Math.ceil(span.from / FRAME_MS) - 4) * BYTES;
    const to = Math.min(frames.length, (Math.floor(span.to / FRAME_MS) + 4) * BYTES);
    const clip = frames.subarray(from, to), audio = hash(clip);
    await save(join(dir, audio + '.mp3'), clip);
    starts.push((length + from) / BYTES * FRAME_MS);
    items.push({ audio, offset: length + from, length: clip.length, end: clip.length / BYTES * FRAME_MS });
    length += frames.length;
    chunks.push(frames);
  }
  // 没有补录时直接复用原文件，字节范围跨过文件头，播放器的时钟从第一帧算。
  let audio = id;
  if (repaired.length) {
    const group = Buffer.concat(chunks);
    audio = hash(group);
    await save(join(dir, audio + '.mp3'), group);
  } else {
    for (const item of items) item.offset += source.mp3.length - source.frames.length;
  }
  const table: TableAudio = { audio, times: [starts], end: length / BYTES * FRAME_MS, items };
  await save(tableIndex(original.file), JSON.stringify({ version: 1, text: say.text, repaired, ...table }));
  return { audio, reused: false, repaired };
}
