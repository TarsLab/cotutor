/** 视频制作技能经 chalk dub 逐句取配音。音频按内容命名，整次成功才换时间表，重配时剪辑仍能读上一版。 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { parseLectureDoc } from '../../../board/lecture.ts';
import { mp3DurationMs } from '../../../media/mp3.ts';
import { cachedTimed, estimateTtsCharacters, synthesizeTimed, ttsModelOf, type TtsOptions } from '../../../media/tts.ts';
import { explainIssues, VideoScriptSchema, type VideoDubTimeline, type VideoScript } from '../../../schema/index.ts';
import { LoadError, NotFoundError } from './load-scene.ts';

async function readScript(file: string): Promise<VideoScript> {
  const raw = await readFile(file, 'utf8').catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') throw new NotFoundError(`找不到视频讲稿 ${file}。用法:cotutor chalk --help`);
    throw e;
  });
  if (extname(file).toLowerCase() === '.md') {
    const doc = parseLectureDoc(raw);
    const issue = doc.issues.find(i => i.level === 'fix');
    if (issue) throw new LoadError(`${file} ${issue.line ? '第 ' + issue.line + ' 行 ' : ''}${issue.text}`);
    return { lines: doc.chapters.map(({ line }, i) => ({ id: `line-${i + 1}`, text: line, pauseAfterMs: 0 })) };
  }
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new LoadError(`${file} 不是有效的 JSON`); }
  const result = VideoScriptSchema.safeParse(value);
  if (!result.success) throw new LoadError(explainIssues(result.error.issues).join('；'));
  return result.data;
}

async function publish(file: string, data: Buffer | string): Promise<void> {
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, data);
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}

export async function dubVideo(file: string, opts: TtsOptions & { voice: string; instruction?: string; dryRun: boolean; out?: string }) {
  const script = await readScript(file);
  const out = resolve(opts.out ?? file.slice(0, -extname(file).length) + '.audio');
  const index = join(out, 'timeline.json');
  if (resolve(file) === index) throw new LoadError('时间表会覆盖输入讲稿，请换一个 --out 目录');
  const config = { voice: opts.voice, model: ttsModelOf(opts.voice), ...(opts.instruction ? { instruction: opts.instruction } : {}) };
  if (opts.dryRun) {
    const pending = new Set<string>();
    let characters = 0;
    const lines = [];
    for (const { id, text } of script.lines) {
      const cached = Boolean(await cachedTimed({ ...config, text }, opts.cacheDir));
      if (!cached && !pending.has(text)) {
        pending.add(text);
        characters += estimateTtsCharacters(text);
      }
      lines.push({ id, cached });
    }
    return { ...config, out, dryRun: true as const, lines, pending: pending.size, characters };
  }

  await mkdir(join(out, 'audio'), { recursive: true });
  const timeline: VideoDubTimeline = { version: 1, ...config, totalMs: 0, lines: [] };
  for (const { id, text, pauseAfterMs } of script.lines) {
    const audio = await synthesizeTimed({ ...config, text }, opts);
    if (!audio.file) throw new LoadError(`镜头「${id}」配音失败：${audio.error}`);
    const bytes = await readFile(audio.file);
    const durationMs = mp3DurationMs(bytes);
    if (!durationMs) throw new LoadError(`镜头「${id}」的 MP3 读不出时长`);
    const path = 'audio/' + createHash('sha256').update(bytes).digest('hex').slice(0, 24) + '.mp3';
    await publish(join(out, path), bytes);
    const startMs = timeline.totalMs;
    // lecture.md 和老师的「看」以整秒标镜头。把不足一秒的余量放在句后，语音照原速播放。
    const next = startMs + Math.ceil((durationMs + pauseAfterMs) / 1000) * 1000;
    timeline.lines.push({ id, text, file: path, startMs, durationMs, pauseAfterMs: next - startMs - durationMs,
      words: audio.words.map(w => ({ text: w.text, startMs: w.begin_time, endMs: w.end_time })) });
    timeline.totalMs = next;
  }
  await publish(index, JSON.stringify(timeline, null, 2) + '\n');
  return { ...config, out, dryRun: false as const, index: 'timeline.json', totalMs: timeline.totalMs, lines: timeline.lines };
}
