/**
 * 配音:听写念词、课包和视频讲稿、课文点读与家长端试听。实时上课时由嘴照念老师的讲稿。
 * 百炼 Qwen-Audio-TTS 的非实时合成:POST 回一个 24 小时有效的音频地址,马上下载。
 * 走哪条线按模型定(src/shared/qianwen.ts):Token Plan 有这个模型就走它;否则百炼按量,端点是业务空间的域名(2026-08-07 实测,公网域名不认)。
 * 模型:id 带前缀的看前缀(以前选的 3.0 基础音色 qwen-audio-3.0-tts-plus-xxx;flash 的音色给 plus 回 400);3.1 的 id 不带前缀,照音色表(tts-voices.ts)的 model;
 * 都不是的老短名走 TTS_MODEL。
 * 点读课文整篇一次合成、要每个字的时间(synthesizeTimed):同一个接口开 SSE(X-DashScope-SSE: enable)加 word_timestamp_enabled,
 * 声音一块一块(base64)、字的时间在 output.sentence.words 里;时间戳只有流式给(非流式不给,WebSocket 也给但要另写一套任务协议)。
 * 2026-11-25 实测:3.0-plus 的基础音色、3.1-plus 龙安灵心都回字级时间戳;《坐井观天》整篇 199 字 SSE 10.9 秒收完;一次最多多少字文档没写。
 * 缓存:按「模型 + 音色 + 字 + 格式(+ 语气)」寻址,放在调用方给的目录(workspace 的 .cotutor/tts/);同一句同一个音色合成过就直接给那个文件,不再花钱。
 * 小课堂的课包与视频都可用 cotutor chalk dub --instruction 指定语气。
 * 失败不抛、不响:结果带原因(不含 key),调用方写进 err.log 或回给家长端;孩子端点了不出声。
 * 测试与探针:COTUTOR_TTS_ENDPOINT 指到假百炼(tests/_fake-tts.ts)。
 */
import { createHash, randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bailianWorkspaceId, qianwenKeys, qianwenLine, ttsUrl, workspaceHost } from '../shared/qianwen.ts';

import { mp3DurationMs } from './mp3.ts';
import { TTS_VOICES } from './tts-voices.ts';

export { TTS_VOICES, type TtsVoice } from './tts-voices.ts';

/** 音色 id 不带模型前缀时用的合成模型 */
export const TTS_MODEL = 'qwen-audio-3.0-tts-plus';
const FORMAT = 'mp3';
const SAMPLE_RATE = 24000;
/** 网络错、5xx、429 最多试几次(间隔 1.5 秒、3 秒);参数与鉴权错不重试 */
const ATTEMPTS = 3;

export interface TtsResult {
  /** 成功 → 音频文件路径(给了 out 就是 out,不然是缓存里那份);失败 → null */
  file: string | null;
  error: string | null;
}

export interface TtsOptions {
  /** 缓存目录(workspace 的 dirs.tts) */
  cacheDir: string;
  env?: NodeJS.ProcessEnv;
  /** 只查本机已完成的配音。未命中不发请求，也不等待其他人正在进行的合成。 */
  cacheOnly?: boolean;
  timeoutMs?: number;
  /** 英语课本独立点读的单词、句子才检查过短的音频。 */
  englishTap?: boolean;
  /** 批量制作在每次实际合成请求前预留用量。缓存命中不调用，重试重新预留，拒绝后不再发送。 */
  beforeSynthesis?: (text: string) => Promise<void>;
}

const MODEL_OF = new Map(TTS_VOICES.map((v) => [v.voice, v.model]));

/** 音色 id 的前缀就是模型;没前缀的照音色表 */
export function ttsModelOf(voice: string): string {
  return /^(qwen-audio-[\d.]+-tts-[a-z]+)-/.exec(voice)?.[1] ?? MODEL_OF.get(voice) ?? TTS_MODEL;
}

/** 课包和视频逐句稿试算使用相同的口径，汉字约两个计费字符。 */
export const estimateTtsCharacters = (text: string): number => [...text].reduce((n, ch) => n + (/\p{Script=Han}/u.test(ch) ? 2 : 1), 0);

/** 这个模型发到哪、带哪把 key;两把 key 都用不上、按量又没有业务空间 id → 原因 */
export function ttsTarget(model: string, env: NodeJS.ProcessEnv = process.env): { url: string; key: string; plan: boolean } | { error: string } {
  const line = qianwenLine(model, qianwenKeys(env));
  const fake = env.COTUTOR_TTS_ENDPOINT?.trim();
  if (fake) return { url: fake, key: line?.key ?? 'sk-test', plan: false };
  if (!line) return { error: '没有百炼的 key(家长端「首页」里填)' };
  if (line.plan) return { url: ttsUrl(line.host), key: line.key, plan: true };
  const ws = bailianWorkspaceId(env);
  if (!ws) return { error: '按量的配音要百炼的业务空间 id(家长端「首页」里填)' };
  return { url: ttsUrl(workspaceHost(ws)), key: line.key, plan: false };
}

/** 同一个文件正在合成:后来的等它,不再花一次钱 */
const inflight = new Map<string, Promise<TtsResult>>();

/** 一句要合成的:字、音色、语气;给了 out 就把音频放到那里(缓存里留一份) */
export interface Say {
  text: string;
  voice: string;
  instruction?: string;
  out?: string;
}

// 2026-12-18 KB2 的 teacher 整份 MP3 只有 456 毫秒。只对较长的英语词句检查，
// 短词和读不出时长的文件沿用原音。备用语气有独立缓存，失败后本进程不再为这条声音请求。
const failedEnglishTaps = new Set<string>();
const SHORT_ENGLISH_MS = 500;
async function englishDuration(file: string): Promise<number | null> {
  const data = await readFile(file).catch(() => null);
  if (!data || !(data[0] === 0xff || data.toString('latin1', 0, 3) === 'ID3')) return null;
  return mp3DurationMs(data);
}

async function withEnglishTap<S extends Say, R extends TtsResult>(
  say: S, opts: TtsOptions, load: (say: S, opts: TtsOptions, attempts: number) => Promise<R>,
): Promise<R> {
  const original = await load(say, opts, ATTEMPTS);
  if (!opts.englishTap || !original.file || say.instruction || !/^[a-z\s'’.,!?-]+$/i.test(say.text)
    || say.text.replace(/[^a-z]/gi, '').length < 7) return original;
  const ms = await englishDuration(original.file);
  if (!ms || ms >= SHORT_ENGLISH_MS || failedEnglishTaps.has(original.file)) return original;
  const clear = await load({ ...say, instruction: '用英语慢一点读，读清每个词的尾音。' },
    { ...opts, timeoutMs: Math.min(3000, opts.timeoutMs ?? 3000) }, 1);
  if (!clear.file && !opts.cacheOnly) failedEnglishTaps.add(original.file);
  return clear.file && (await englishDuration(clear.file) ?? 0) >= SHORT_ENGLISH_MS ? clear : original;
}

/** 合成一句 */
export async function synthesize(say: Say, opts: TtsOptions): Promise<TtsResult> {
  const r = await withEnglishTap(say, opts, plainAudio);
  if (!r.file || !say.out) return r;
  try {
    await copyFile(r.file, say.out);
    return { file: say.out, error: null };
  } catch (err) {
    return { file: null, error: `合成好了但放不到 ${say.out}:${err instanceof Error ? err.message : String(err)}` };
  }
}

async function plainAudio(say: Say, opts: TtsOptions, attempts: number): Promise<TtsResult> {
  const model = ttsModelOf(say.voice);
  const key = createHash('sha256').update(JSON.stringify({ format: FORMAT, ...(say.instruction ? { instruction: say.instruction } : {}), model, sampleRate: SAMPLE_RATE, text: say.text, voice: say.voice })).digest('hex');
  const cached = join(opts.cacheDir, `${key.slice(0, 24)}.${FORMAT}`);
  if ((await stat(cached).catch(() => null))?.size) return { file: cached, error: null };
  if (opts.cacheOnly) return { file: null, error: '本机没有这句配音' };
  let p = inflight.get(cached);
  if (!p) {
    p = fetchAudio(model, say, cached, opts, attempts).finally(() => inflight.delete(cached));
    inflight.set(cached, p);
  }
  return p;
}

interface TtsReply {
  request_id?: string;
  code?: string;
  message?: string;
  output?: { audio?: { url?: string } };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function fetchAudio(model: string, say: Say, file: string, opts: TtsOptions, attempts: number): Promise<TtsResult> {
  const fail = (error: string): TtsResult => ({ file: null, error });
  const target = ttsTarget(model, opts.env ?? process.env);
  if ('error' in target) return fail(target.error);
  const timeoutMs = opts.timeoutMs ?? 60_000;
  let last = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) await sleep(1500 * (attempt - 1));
    if (opts.beforeSynthesis) {
      try { await opts.beforeSynthesis(say.text); }
      catch (e) { return fail(e instanceof Error ? e.message : '未能预留配音用量'); }
    }
    try {
      const res = await fetch(target.url, {
        method: 'POST',
        headers: { authorization: `Bearer ${target.key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, input: { text: say.text, voice: say.voice, format: FORMAT, sample_rate: SAMPLE_RATE, ...(say.instruction ? { instruction: say.instruction } : {}) } }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const raw = await res.text();
      let j: TtsReply = {};
      try {
        j = JSON.parse(raw) as TtsReply;
      } catch {
        /* 不是 JSON:按状态码说 */
      }
      const detail = `${j.code ?? ''} ${j.message ?? raw.slice(0, 200)}`.trim();
      if (res.status === 401 || res.status === 403) return fail(`百炼不认这把 key(HTTP ${res.status}:${detail});看家长端「首页」里填的 key${target.plan ? '' : '与业务空间'},业务空间要开通 ${model}`);
      if (res.status === 429 || res.status >= 500) {
        last = `百炼${res.status === 429 ? '限流或额度不够' : '出错'}(HTTP ${res.status}:${detail})`;
        continue;
      }
      if (!res.ok) return fail(`合成被拒(HTTP ${res.status}:${detail});核对音色 ${say.voice} 和字`);
      const url = j.output?.audio?.url;
      if (!url) return fail(`百炼没给音频地址(request_id ${j.request_id ?? '?'})`);
      const audio = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!audio.ok) {
        last = `下载音频失败(HTTP ${audio.status})`;
        continue;
      }
      const bytes = Buffer.from(await audio.arrayBuffer());
      if (!bytes.length) return fail('百炼给的音频是空的');
      // 先写到旁边再改名:缓存里只有整份(别的请求看见就能直接给)
      await mkdir(opts.cacheDir, { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, bytes);
      await rename(tmp, file);
      return { file, error: null };
    } catch (err) {
      last = err instanceof Error && err.name === 'TimeoutError' ? `等了 ${timeoutMs / 1000} 秒没合成完` : `连不上百炼:${err instanceof Error ? err.message : String(err)}`;
    }
  }
  return fail(last);
}

/** 一个字(标点粘在后一个字前面:「。我」)在声音里从第几毫秒到第几毫秒 */
export interface TtsWord { text: string; begin_time: number; end_time: number }
export interface TimedResult { file: string | null; words: TtsWord[]; error: string | null }

const timedInflight = new Map<string, Promise<TimedResult>>();

type TimedSay = Pick<Say, 'text' | 'voice' | 'instruction'> & { pronunciation?: Record<string, string> };

/** 识字表保留原字。百炼的 hot_fix.pronunciation 用带调号数字的拼音，同一字在不同课的两个音各自缓存。 */
function printedPronunciation(say: TimedSay) {
  const pairs = Object.entries(say.pronunciation ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return pairs.length ? { hot_fix: { pronunciation: pairs.map(([c, py]) => ({ [c]: py })) } } : {};
}

function timedKey(say: TimedSay, cacheDir: string): string {
  const model = ttsModelOf(say.voice);
  const key = createHash('sha256').update(JSON.stringify({ format: FORMAT, ...(say.instruction ? { instruction: say.instruction } : {}), ...printedPronunciation(say), model, sampleRate: SAMPLE_RATE, text: say.text, voice: say.voice, words: true })).digest('hex').slice(0, 24);
  return join(cacheDir, key);
}

/** 只查本 workspace 的音频与字词时间，用于试算，也让合成时复用同一份缓存。 */
export async function cachedTimed(say: TimedSay, cacheDir: string): Promise<TimedResult | null> {
  const key = timedKey(say, cacheDir);
  const meta = await readFile(key + '.words.json', 'utf8').then(JSON.parse).catch(() => null);
  const words = Array.isArray(meta) ? meta : meta?.words;
  if (!Array.isArray(words) || !words.every(w => w && typeof w.text === 'string' && Number.isFinite(w.begin_time) && Number.isFinite(w.end_time))) return null;
  // 早期缓存只有词表，旁边同名的 MP3 仍可复用。新词表指到不可变的音频，并发重配也能取回配套的一对。
  if (!Array.isArray(meta) && (typeof meta?.audio !== 'string' || !/^[0-9a-f]{24}\.mp3$/.test(meta.audio))) return null;
  const file = Array.isArray(meta) ? key + '.mp3' : join(cacheDir, meta.audio);
  return (await stat(file).catch(() => null))?.size ? { file, words, error: null } : null;
}

/**
 * 合成一段并取字词时间。音频按内容命名，再按请求的 key 发布词表。整篇点读和视频逐句配音共用。
 * 失败不抛,结果带原因
 */
export async function synthesizeTimed(say: TimedSay, opts: TtsOptions): Promise<TimedResult> {
  return withEnglishTap(say, opts, timedAudio);
}

async function timedAudio(say: TimedSay, opts: TtsOptions, attempts: number): Promise<TimedResult> {
  const had = await cachedTimed(say, opts.cacheDir);
  if (had) return had;
  if (opts.cacheOnly) return { file: null, words: [], error: '本机没有这段配音' };
  const key = timedKey(say, opts.cacheDir);
  let p = timedInflight.get(key);
  if (!p) {
    p = fetchTimed(ttsModelOf(say.voice), say, key + '.words.json', opts, attempts).finally(() => timedInflight.delete(key));
    timedInflight.set(key, p);
  }
  return p;
}

interface SseEvent {
  code?: string;
  message?: string;
  output?: { audio?: { data?: string }; sentence?: { index?: number; words?: (TtsWord & { begin_index?: number })[] } };
}

async function fetchTimed(model: string, say: TimedSay, meta: string, opts: TtsOptions, attempts: number): Promise<TimedResult> {
  const fail = (error: string): TimedResult => ({ file: null, words: [], error });
  const target = ttsTarget(model, opts.env ?? process.env);
  if ('error' in target) return fail(target.error);
  const timeoutMs = opts.timeoutMs ?? 180_000;
  let last = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) await sleep(1500 * (attempt - 1));
    if (opts.beforeSynthesis) {
      try { await opts.beforeSynthesis(say.text); }
      catch (e) { return fail(e instanceof Error ? e.message : '未能预留配音用量'); }
    }
    try {
      const res = await fetch(target.url, {
        method: 'POST',
        headers: { authorization: `Bearer ${target.key}`, 'content-type': 'application/json', 'X-DashScope-SSE': 'enable' },
        body: JSON.stringify({ model, input: { text: say.text, voice: say.voice, format: FORMAT, sample_rate: SAMPLE_RATE, word_timestamp_enabled: true, ...printedPronunciation(say), ...(say.instruction ? { instruction: say.instruction } : {}) } }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const raw = await res.text();
      if (!res.ok) {
        let j: SseEvent = {};
        try { j = JSON.parse(raw) as SseEvent; } catch { /* 不是 JSON */ }
        const detail = `${j.code ?? ''} ${j.message ?? raw.slice(0, 200)}`.trim();
        if (res.status === 401 || res.status === 403) return fail(`百炼不认这把 key(HTTP ${res.status}:${detail});业务空间要开通 ${model}`);
        if (res.status === 429 || res.status >= 500) { last = `百炼${res.status === 429 ? '限流或额度不够' : '出错'}(HTTP ${res.status}:${detail})`; continue; }
        return fail(`合成被拒(HTTP ${res.status}:${detail});核对音色 ${say.voice} 和字`);
      }
      // 一行 data: {...} 一个事件;字的时间同一句会重发(句末带全),按句号 + 起始位置去重、留先来的顺序
      const chunks: Buffer[] = [];
      const words = new Map<string, TtsWord>();
      let bad = '';
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data:')) continue;
        let e: SseEvent;
        try { e = JSON.parse(line.slice(5)) as SseEvent; } catch { continue; }
        if (e.code) bad = `${e.code} ${e.message ?? ''}`.trim();
        if (e.output?.audio?.data) chunks.push(Buffer.from(e.output.audio.data, 'base64'));
        const sent = e.output?.sentence;
        for (const w of sent?.words ?? []) {
          const k = `${sent?.index ?? 0}.${w.begin_index ?? w.begin_time}`;
          if (!words.has(k)) words.set(k, { text: w.text, begin_time: w.begin_time, end_time: w.end_time });
        }
      }
      const bytes = Buffer.concat(chunks);
      if (bad) return fail(`合成被拒(${bad})`);
      if (!bytes.length) return fail('百炼给的音频是空的');
      const audio = createHash('sha256').update(bytes).digest('hex').slice(0, 24) + '.mp3';
      const file = join(opts.cacheDir, audio);
      const wordList = [...words.values()];
      await mkdir(opts.cacheDir, { recursive: true });
      const tmp = `${file}.${randomUUID()}.tmp`;
      await writeFile(tmp, bytes);
      await rename(tmp, file);
      const metaTmp = `${meta}.${randomUUID()}.tmp`;
      await writeFile(metaTmp, JSON.stringify({ audio, words: wordList }));
      await rename(metaTmp, meta);
      return { file, words: wordList, error: null };
    } catch (err) {
      last = err instanceof Error && err.name === 'TimeoutError' ? `等了 ${timeoutMs / 1000} 秒没合成完` : `连不上百炼:${err instanceof Error ? err.message : String(err)}`;
    }
  }
  return fail(last);
}
