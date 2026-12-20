/**
 * GET /api/kid/textbook/grid-voice?tutor&zone 回第 76 页指定题的固定短句对应的 PCM16（base64）。
 * 数格时不能等网络逐次合成。Mac 用本机中文声音在家庭缓存里备好一份，不调用云配音，
 * 不在安装包里分发系统声音。没有这一路时回 204，让舞台用平板自己的朗读或无声节拍。
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { GRID_CUES, GRID_HZ, pageCues } from '../../schema/book-grid-voice.ts';
import { SQUARES_ZONE } from '../../schema/book-squares.ts';
import { canonicalSubject } from '../../schema/config.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { pcmOfWav } from '../../shared/wav.ts';
import type { RouteResult } from './app.ts';

const args = ['-v', 'Tingting', '-r', '208', '--file-format=WAVE', '--data-format=LEI16@' + GRID_HZ];
const preparing = new Map<string, Promise<void>>();

/** 句间留足静音，再按波形剪掉。切段数或时长异常就放弃，避免把下一个数的声音配给这一格。 */
export function gridClips(wav: Buffer, cues = GRID_CUES) {
  const raw = pcmOfWav(wav);
  if (!raw || raw.rate !== GRID_HZ || raw.channels !== 1) return null;
  const { pcm } = raw;
  const ranges: [number, number][] = [];
  const ms = 2 * GRID_HZ / 1000;
  for (let i = 0; i + 1 < pcm.length; i += 2) {
    if (Math.abs(pcm.readInt16LE(i)) < 64) continue;
    const last = ranges.at(-1);
    if (!last || i - last[1] > 850 * ms) ranges.push([i, i + 2]);
    else last[1] = i + 2;
  }
  if (ranges.length !== cues.length) return null;
  const clips: Record<string, string> = {};
  for (const [i, [a, b]] of ranges.entries()) {
    const cue = cues[i];
    if (b - a < ms * 100 || b - a > ms * (cue.length === 1 ? 700 : 7000)) return null;
    clips[cue] = pcm.subarray(Math.max(0, a - 24 * ms), b + 45 * ms).toString('base64');
  }
  return clips;
}

async function prepare(dir: string, file: string, script: string, cues: string[]) {
  if ((await stat(file).catch(() => null))?.size) return;
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(join(dir, 'grid-'));
  try {
    const wav = join(tmp, 'voice.wav');
    await promisify(execFile)('/usr/bin/say', [...args, '-o', wav, script], { timeout: 15000 });
    const clips = gridClips(await readFile(wav), cues);
    if (!clips) throw new Error('课本配音分句未对齐');
    const json = join(tmp, 'clips.json');
    await writeFile(json, JSON.stringify(clips));
    await rename(json, file);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

export async function gridVoice(ws: Workspace, q: URLSearchParams): Promise<RouteResult> {
  const tutor = ws.config.tutors[q.get('tutor') ?? ''];
  const cues = pageCues(q.get('zone') ?? SQUARES_ZONE);
  if (!cues.length || !tutor?.enabled || canonicalSubject(tutor.subject) !== '数学') return { status: 404, json: { error: 'not_found' } };
  const empty = { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
  if (process.platform !== 'darwin') return empty;
  const script = cues.join('[[slnc 1800]]');
  const key = createHash('sha256').update(JSON.stringify([args, script])).digest('hex').slice(0, 24);
  const file = join(ws.dirs.tts, 'grid-' + key + '.json');
  let task = preparing.get(file);
  if (!task) {
    task = prepare(ws.dirs.tts, file, script, cues).finally(() => preparing.delete(file));
    preparing.set(file, task);
  }
  try {
    await task;
    return { status: 200, file, contentType: 'application/json' };
  } catch {
    return empty;
  }
}
