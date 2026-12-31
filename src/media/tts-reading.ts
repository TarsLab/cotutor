/**
 * 语文课本的云端配音。字词表用语气指令控制节奏，正文先整篇朗读。
 * 2026-12-18 千问 3.1 有时逐字返回匀分的时间，甚至把没有念的句子也排进去。
 * 保留整篇的自然语气，长段持续匀分时按句重配，音频和分句时钟一起替换。只处理能无损拼接的同格式 MP3。
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { synthesizeTimed, ttsModelOf, type TtsOptions, type TimedResult, type TtsWord } from './tts.ts';

/** 连续 12 字的时长相差至多 1ms。整段都对齐 80ms 帧才排除，均分取整也可能交替出现 239 和 240。 */
export function uniformReading(words: readonly TtsWord[], length = 12): boolean {
  if (!Number.isInteger(length) || length < 1) return false;
  for (let i = 0; i + length <= words.length; i++) {
    let lo = Infinity, hi = 0;
    for (let j = i; j < i + length; j++) {
      const duration = words[j].end_time - words[j].begin_time;
      lo = Math.min(lo, duration);
      hi = Math.max(hi, duration);
      if (lo <= 0 || hi - lo > 1) break;
    }
    if (lo > 0 && hi - lo <= 1 && (lo !== hi || lo % 80 !== 0)) return true;
  }
  return false;
}

/** 以自然段和句末为先，过长的排比句再在逗号处断开。不要把引号、问号单独念。 */
export function readingGroups(text: string, limit = 48): string[] {
  const groups: string[] = [];
  for (const para of text.split('\n')) {
    let part = '';
    const commit = () => { if (part.trim()) groups.push(part); part = ''; };
    const boundary = limit === 1 ? /(?<=[，。！？；…：][”’」』]*)(?=[^，。！？；…：”’」』])/u : /(?<=[，。！？；…][”’」』]*)(?=[^，。！？；…”’」』])/u;
    for (const clause of para.split(boundary)) {
      if (part && part.length + clause.length > limit) commit();
      part += clause;
      if (part.length >= Math.min(20, limit) && /[。！？；…][”’」』]*$/u.test(clause)) commit();
    }
    commit();
  }
  return groups;
}

/** 只接受百炼的 MPEG-2 Layer III、24k、单声道 160kbps 恒定帧。去掉每段的 ID3，保留独立帧和编码尾部静音。 */
export function readingFrames(mp3: Buffer): Buffer | null {
  let from = 0;
  if (mp3.toString('ascii', 0, 3) === 'ID3') {
    if (mp3.length < 10 || mp3[5] & 16) return null;
    for (let i = 6; i < 10; i++) from = from * 128 + mp3[i];
    from += 10;
  }
  const data = mp3.subarray(from);
  if (!data.length || data.length % 480 || data[4] !== 0 || /^(Info|Xing)$/.test(data.toString('ascii', 13, 17))) return null;
  for (let i = 0; i < data.length; i += 480) {
    if (data[i] !== 255 || data[i + 1] !== 0xf3 || data[i + 2] !== 0xe4 || data[i + 3] >> 6 !== 3) return null;
  }
  return data;
}

/** 24 kHz、160 kbps 的独立 MP3 帧才可以单项替换，不能引用相邻帧的比特库。 */
export function independentFrames(bytes: Buffer): boolean {
  if (readingFrames(bytes)?.length !== bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 480) if (bytes[i + 4] !== 0) return false;
  return true;
}

type Request = { text: string; voice: string };
type Load = (text: string, instruction?: string, pronunciation?: Record<string, string>) => Promise<TimedResult>;

/** 字表里相邻的字可能恰好成词。按表的用途给出停顿位置，保留原文和课本指定的读音。 */
export function listReadingHint(list?: string): string | undefined {
  if (list === '识字表' || list === '写字表')
    return '请像一位耐心的小学语文老师，陪孩子指着课本认生字。用标准普通话慢慢读，每个字的声调读完整，字与字之间自然停一拍，让孩子有时间看清字形。语气亲切，不拖长尾音。';
  if (list === '词语表')
    return '请像一位耐心的小学语文老师，陪孩子指着课本认词语。用标准普通话慢慢读，每个词一口气自然读完，保留轻声和儿化。词与词之间停一拍，让孩子有时间找到下一个词。';
}

/** 3.1 重配中实听不清的发音。用语气指令保留原文和字时间，避免把印刷文字改成注音。 */
function readingHint(text: string): string | undefined {
  if (text.includes('ɑ、o、e')) return '请用普通话慢慢地朗读，三个拼音单韵母 ɑ、o、e 要逐个读清，在每个字母之间留出清楚的停顿。';
  if (text.includes('串串')) return '请用标准普通话朗读，吐字清晰自然。注意“串串”读作 chuàn chuàn。';
  if (text.includes('人们')) return '请用标准普通话朗读，吐字清晰自然。注意“人们”读作 rén men，首字声母要读准 r。';
}

// 连着喊同一个字，有时会把第一声的切点落在吸气声里。只认标点隔开的独立叠词。
const repeatedCalls = (text: string) => /(?:^|[：“「，！])([\p{Script=Han}])[，！]\1[，！]\1[，！…。]/u.test(text);

export function needsReadingRepair(text: string, words: readonly TtsWord[]): boolean {
  return uniformReading(words) || text.includes('薄雾') || repeatedCalls(text) || (text.includes('ɑ、o、e') && words.some(w => /[ɑoe]/.test(w.text) && w.end_time - w.begin_time < 200));
}

const hash = (v: string | Buffer) => createHash('sha256').update(v).digest('hex').slice(0, 24);
const pending = new Map<string, Promise<TimedResult>>();
const failed = new Set<string>();

/** 先沿用已有的整篇配音。遇长串均分、重复拟声词或需纠音的正文时重配，每段仍走标准内容缓存。 */
export async function synthesizeReading(say: Request, opts: TtsOptions): Promise<TimedResult> {
  const load: Load = (text, instruction, pronunciation) => synthesizeTimed({ ...say, text, instruction, pronunciation }, opts);
  const original = await load(say.text);
  if (!original.file || ttsModelOf(say.voice) !== 'qwen-audio-3.1-tts-plus' || !needsReadingRepair(say.text, original.words)) return original;
  const key = join(opts.cacheDir, hash(JSON.stringify(['reading-v3', basename(original.file), say.text, say.voice])) + '.reading.json');
  if (failed.has(key)) return original;
  // 只查缓存不能等待联网修音，也不能把暂缺录音记成修音失败。
  if (opts.cacheOnly) return assemble(say.text, original.file, key, load, opts.cacheDir).catch(() => original);
  let result = pending.get(key);
  if (!result) {
    result = assemble(say.text, original.file, key, load, opts.cacheDir).catch(() => {
      // 上游暂时不可用时仍让孩子能听原声。重复点读不会一遍遍请求失败的段。
      failed.add(key);
      return original;
    }).finally(() => pending.delete(key));
    pending.set(key, result);
  }
  return result;
}

/** 分段后仍等分时，最后只在停顿处再切一次。单句不再拆字，重复句共用同一份配音。 */
export async function readingTakes(text: string, load: Load): Promise<TimedResult[]> {
  const groups = readingGroups(text);
  if (groups.length === 1) groups.splice(0, 1, ...readingGroups(text, 1));
  if (groups.length < 2 || groups.length > 48 || groups.join('') !== text.replaceAll('\n', '')) return [];
  const parts: TimedResult[][] = [];
  for (let i = 0; i < groups.length; i += 3) {
    const batch = await Promise.allSettled(groups.slice(i, i + 3).map(async group => {
      const clauses = readingGroups(group, 1);
      const separate = clauses.length > 1 && clauses.length <= 12 && clauses.join('') === group;
      const read = (line: string) => {
        // 已知词的读音限定在当前短句。该句如另有一个“薄”字，不能用同一读音覆盖。
        const tone = line.includes('薄雾') && !line.replaceAll('薄雾', '').includes('薄') ? { 薄: 'bo2' } : undefined;
        return load(line, readingHint(line), tone);
      };
      if (!separate || !(repeatedCalls(group) || group.includes('薄雾'))) {
        const r = await read(group);
        if (!r.file) throw Error('配音失败');
        if (!separate || !uniformReading(r.words, 4)) return [r];
      }
      const clips = [];
      for (const clause of clauses) {
        const clip = await read(clause);
        if (!clip.file) throw Error('分句配音失败');
        clips.push(clip);
      }
      return clips;
    }));
    for (const part of batch) {
      if (part.status === 'rejected') throw part.reason;
      parts.push(part.value);
    }
  }
  return parts.flat();
}

async function assemble(text: string, original: string, key: string, load: Load, cacheDir: string): Promise<TimedResult> {
  const hit = await readFile(key, 'utf8').then(JSON.parse).catch(() => null);
  if (hit && /^[0-9a-f]{24}\.mp3$/.test(hit.audio) && Array.isArray(hit.words) && hit.words.length &&
    hit.words.every((w: TtsWord) => typeof w?.text === 'string' && Number.isFinite(w.begin_time) && Number.isFinite(w.end_time) &&
      w.begin_time >= 0 && w.begin_time < w.end_time)) {
    const file = join(cacheDir, hit.audio);
    if ((await stat(file).catch(() => null))?.size) return { file, words: hit.words, error: null };
  }
  if (!readingFrames(await readFile(original))) throw Error('不是可拼接的 MP3');
  const clips = await readingTakes(text, load);
  if (!clips.length) throw Error('不能按停顿断开');
  const words: TtsWord[] = [], chunks: Buffer[] = [];
  let offset = 0;
  for (const clip of clips) {
    const data = clip.file && readingFrames(await readFile(clip.file));
    if (!data || !clip.words.length) throw Error('分段配音格式不一致');
    const duration = data.length / 480 * 24;
    for (const w of clip.words) {
      if (!(w.begin_time >= 0 && w.begin_time < duration && w.end_time > w.begin_time && w.end_time <= duration + 24)) throw Error('字时间越出配音');
      words.push({ text: w.text, begin_time: offset + w.begin_time, end_time: offset + Math.min(duration, w.end_time) });
    }
    chunks.push(data);
    offset += duration;
  }
  const data = Buffer.concat(chunks);
  const audio = hash(data) + '.mp3', file = join(cacheDir, audio);
  for (const [path, body] of [[file, data], [key, JSON.stringify({ audio, words })]] as const) {
    const tmp = path + '.' + randomUUID() + '.tmp';
    await writeFile(tmp, body);
    await rename(tmp, path);
  }
  return { file, words, error: null };
}
