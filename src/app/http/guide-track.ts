/**
 * 家长试听和作业借例共用的讲法音轨。先逐句核对包里的原文和录音，再按实际播放的 MP3 帧计时。
 * 只拼调用者已经准许的步骤。家长整题另存，孩子的点读接口只能取到借例的开头。
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkGuideFiles } from './guide-recovery.ts';
import { readGuideClip } from '../../memory/textbook-guide-audio.ts';
import type { BookExplanation, Workspace } from '../../schema/index.ts';
import { guideMp3Frames } from '../../shared/guide-mp3.ts';

export async function guideTrack(ws: Workspace, source: string | undefined, script: BookExplanation,
  steps: readonly { say: string }[], audience: 'parent' | 'example') {
  if (!source || !script.audio || !steps.length) return;
  const frames: Buffer[] = [], times: number[] = [];
  let end = 0;
  for (const step of steps) {
    const clip = await readGuideClip(ws.root, source, script, step.say);
    const take = clip && guideMp3Frames(clip.data, clip.durationMs);
    if (!take) {
      void checkGuideFiles(ws, source);
      return;
    }
    times.push(end);
    end += take.ms;
    frames.push(take.frames);
  }
  const track = Buffer.concat(frames);
  const audio = createHash('sha256').update(track).digest('hex').slice(0, 24);
  const dir = audience === 'parent' ? join(ws.dirs.tts, 'guide-preview') : ws.dirs.tts;
  const file = join(dir, audio + '.mp3');
  const cached = await readFile(file).catch(() => null);
  if (!cached?.equals(track)) {
    await mkdir(dir, { recursive: true });
    const tmp = join(dir, randomUUID() + '.tmp');
    try {
      await writeFile(tmp, track, { flag: 'wx' });
      await rename(tmp, file);
    } finally { await rm(tmp, { force: true }); }
  }
  return { file, times, end, audio };
}
