/**
 * 语文三表预制录音的请求和索引。预制脚本和课堂按同一份整组原声查找，
 * 拼音、音色或读法变了就不会沿用旧切点。孩子端用字节范围就地点读，录像仍按音频编号取声。
 */
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { numberedPinyin, readLessonText, type ReadText } from '../../chalk/index.ts';
import { cachedTimed } from '../../media/tts.ts';
import { listReadingHint } from '../../media/tts-reading.ts';

export type TableClip = { audio: string; offset: number; length: number; end: number };
export type TableAudio = { audio: string; times: number[][]; end: number; items: TableClip[] };
// 百炼 24k 单声道 160kbps，一帧 576 个采样。字节偏移包含 ID3，播放器的时钟不含。
export const TABLE_FRAME_MS = 24, TABLE_FRAME_BYTES = 480;

export function tableSpeech(part: ReadText, voice: string) {
  const instruction = listReadingHint(part.list);
  if (!instruction || !part.sents.length) return;
  const pronunciation: Record<string, string> = {};
  if (part.readings) for (const [i, c] of part.sents.entries()) {
    const py = numberedPinyin(part.readings[i] ?? '');
    if (!py || (pronunciation[c] && pronunciation[c] !== py)) return;
    pronunciation[c] = py;
  }
  return { text: readLessonText([part]), voice, pronunciation, instruction };
}

export const tableIndex = (original: string) => join(dirname(original), basename(original, '.mp3') + '.table.json');
const audioId = (id: unknown) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id);

/** 仅查本机。旧缓存、坏索引或缺文件走原来的点读路径，预取不会发起合成。 */
export async function cachedTable(part: ReadText, voice: string, dir: string, item: number | null) {
  const say = tableSpeech(part, voice);
  if (!say) return null;
  const original = await cachedTimed(say, dir);
  if (!original?.file) return null;
  const meta = await readFile(tableIndex(original.file), 'utf8').then(JSON.parse).catch(() => null);
  if (meta?.version !== 1 || meta.text !== say.text || !audioId(meta.audio) ||
      !Array.isArray(meta.items) || meta.items.length !== part.sents.length ||
      !Array.isArray(meta.times) || meta.times.length !== 1 || !Array.isArray(meta.times[0]) ||
      meta.times[0].length !== part.sents.length) return null;
  const { audio, times, end, items }: TableAudio = meta;
  const size = async (id: string) => (await stat(join(dir, id + '.mp3')).catch(() => null))?.size;
  const length = await size(audio);
  if (!length || !Number.isSafeInteger(end) || end <= 0 || end % TABLE_FRAME_MS) return null;
  const header = length - end / TABLE_FRAME_MS * TABLE_FRAME_BYTES;
  if (header < 0) return null;
  for (const [i, clip] of items.entries()) {
    const ms = times[0][i];
    if (!audioId(clip?.audio) || !Number.isSafeInteger(ms) || ms < 0 || ms % TABLE_FRAME_MS ||
        clip.offset !== header + ms / TABLE_FRAME_MS * TABLE_FRAME_BYTES ||
        !Number.isSafeInteger(clip.length) || clip.length <= 0 || clip.length % TABLE_FRAME_BYTES ||
        clip.end !== clip.length / TABLE_FRAME_BYTES * TABLE_FRAME_MS || ms + clip.end > (times[0][i + 1] ?? end)) return null;
  }
  if (item === null) return { audio, times, end, items };
  const clip = items[item];
  if (!clip || await size(clip.audio) !== clip.length) return null;
  return { audio: clip.audio, times: [[0]], end: clip.end };
}
