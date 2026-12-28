/**
 * 普通数学讲稿的逐句录音。制稿按原文绑定，安装按音频摘要去重，播放只读当前题稿引用。
 * 逐个验完才允许安装器切代。中断时留下的正确对象可供重试和旧课使用，临时下载地址不落盘。
 */
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BookExplanation, GuideClip, GuideRelease, PackedZone, ZonePack } from '../schema/index.ts';
import { GUIDE_FILE_BATCH } from '../schema/textbook-guides.ts';
import { guideAudioTexts } from '../schema/book-voice-cues.ts';
import { checkGuideMp3 } from '../shared/guide-mp3.ts';
import { guideObjectsDir } from './textbook-disk.ts';

type Remote = NonNullable<GuideRelease['audio']>[number];
export type ReceiveGuideClip = ((file: Remote) => Promise<Buffer>) & { prepare?: (files: Remote[]) => Promise<void> };
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

export function guideAudioObjects(content: ZonePack['content']) {
  const objects = new Map<string, GuideClip>();
  let bytes = 0;
  function visit(q: PackedZone, fallback: boolean) {
    q.children?.forEach(child => visit(child, fallback));
    const script = q.explanation, activity = q.teacher?.activity;
    if (!script?.audio) return;
    if (fallback || content.layout !== 'math' || !script.follow ||
        activity?.layout === 'explore' && activity.parts.some(p => p.work?.program))
      throw new Error(q.id + '：逐句录音只适用于普通数学跟学讲稿');
    const texts = guideAudioTexts(script), { clips } = script.audio;
    if (texts.length !== clips.length || clips.some((clip, i) => clip.textSha256 !== digest(texts[i])))
      throw new Error(q.id + '：录音与跟学或讲法原文不一致');
    for (const clip of clips) {
      const previous = objects.get(clip.sha256);
      if (previous && (previous.bytes !== clip.bytes || previous.durationMs !== clip.durationMs))
        throw new Error(q.id + '：同一录音的大小或时长不一致');
      if (!previous) {
        objects.set(clip.sha256, clip);
        bytes += clip.bytes;
        if (objects.size > 8192 || bytes > 512 * 1024 * 1024) throw new Error('讲稿录音超出整册限制');
      }
    }
  }
  for (const page of content.pages) for (const q of page.zones) visit(q, !!page.fallback);
  return objects;
}

const folder = (root: string, source: string) => join(guideObjectsDir(root, source), 'audio');
const valid = (clip: GuideClip, data: Buffer) =>
  data.length === clip.bytes && digest(data) === clip.sha256 && checkGuideMp3(data, clip.durationMs);

async function cached(dir: string, clip: GuideClip) {
  const file = join(dir, clip.sha256 + '.mp3');
  const stat = await lstat(file).catch(() => null);
  if (!stat?.isFile() || stat.size !== clip.bytes) return;
  const data = await readFile(file).catch(() => null);
  if (data && valid(clip, data)) return data;
}

export async function readGuideClip(root: string, source: string, script: BookExplanation, text: string) {
  const key = digest(text);
  const clip = script.audio?.clips.find(c => c.textSha256 === key);
  if (!clip || !/^[a-f0-9]{64}$/.test(clip.sha256)) return;
  const data = await cached(folder(root, source), clip);
  if (data) return { data, durationMs: clip.durationMs };
}

export async function prepareGuideAudio(root: string, pack: ZonePack, release?: GuideRelease, receive?: ReceiveGuideClip) {
  const required = guideAudioObjects(pack.content), inline = pack.audio;
  // 互动录音按讲词在签名清单里核对。两类题共用摘要和缓存，不能给同一对象声明两个长度。
  for (const p of release?.programs ?? []) for (const { sha256, bytes, durationMs, text } of p.clips) {
    const old = required.get(sha256);
    if (old && (old.bytes !== bytes || old.durationMs !== durationMs)) throw new Error('互动录音的大小或时长不一致');
    required.set(sha256, { sha256, bytes, durationMs, textSha256: digest(text) });
  }
  const remote = new Map(release?.audio?.map(f => [f.sha256, f]));
  if (!required.size && !inline && !release?.audio) return;
  if (!required.size || (release
    ? inline || !receive || remote.size !== release.audio?.length || remote.size !== required.size ||
      [...required.values()].some(c => remote.get(c.sha256)?.bytes !== c.bytes)
    : !inline || Object.keys(inline).length !== required.size || [...required.keys()].some(id => !inline[id])))
    throw new Error('讲稿录音清单缺失、重复或与题稿不符');

  const dir = folder(root, pack.content.source.sha256);
  await mkdir(dir, { recursive: true });
  if (!(await lstat(dir)).isDirectory()) throw new Error('录音目录无效');
  const stats = { clips: required.size, reused: 0, writtenBytes: 0 };
  async function install(clip: GuideClip, missing: boolean) {
    const id = clip.sha256, local = inline && Buffer.from(inline[id], 'base64');
    if (local && (local.toString('base64') !== inline![id] || !valid(clip, local))) throw new Error('随包录音校验失败');
    if (!missing && await cached(dir, clip)) { stats.reused++; return; }
    const data = local ?? await receive!(remote.get(id)!);
    if (!local && !valid(clip, data)) throw new Error('下载的讲稿录音校验失败');
    const tmp = join(dir, randomUUID() + '.tmp');
    try {
      await writeFile(tmp, data, { flag: 'wx' });
      await rename(tmp, join(dir, id + '.mp3'));
      stats.writtenBytes += data.length;
    } finally { await rm(tmp, { force: true }); }
  }
  // 分批等待，某一条失败时不能再发起下一批请求。
  const clips = [...required.values()];
  for (let i = 0; i < clips.length; i += GUIDE_FILE_BATCH) {
    let batch = clips.slice(i, i + GUIDE_FILE_BATCH);
    const checkFirst = !inline && !!receive?.prepare;
    if (checkFirst) {
      const hits = await Promise.all(batch.map(async c => !!await cached(dir, c)));
      batch = batch.filter((_, j) => !hits[j]);
      stats.reused += hits.length - batch.length;
      if (batch.length) await receive!.prepare!(batch.map(c => remote.get(c.sha256)!));
    }
    for (let j = 0; j < batch.length; j += 4) {
      const settled = await Promise.allSettled(batch.slice(j, j + 4).map(c => install(c, checkFirst)));
      for (const result of settled) if (result.status === 'rejected') throw result.reason;
    }
  }
  return stats;
}
