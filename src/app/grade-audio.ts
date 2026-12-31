/**
 * 已审配音的文件校验。安装时逐一验收整包，课堂只读当前项或当前组，防止更新或磁盘损坏时误用其他教材的录音。
 * 已装目录由 shipped.json 的清单摘要指定，文件名只能由校验过的摘要生成。
 */
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GRADE_AUDIO_VOLUME_BYTES, GradeAudioManifestSchema, gradeAudioClipFits, gradeAudioClipLimit, type GradeAudioManifest } from '../schema/grade-audio.ts';
import { GRADE_AUDIO_DIR, type Workspace } from '../schema/workspace.ts';
import { independentFrames } from '../media/tts-reading.ts';
import { readManifest } from './cli/shipped.ts';

export const audioDigest = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

async function plainFile(path: string, max: number): Promise<Buffer> {
  const info = await lstat(path);
  if (!info.isFile() || !info.size || info.size > max) throw Error('配音文件类型或大小异常');
  return readFile(path);
}

export async function audioManifest(dir: string, grade: number) {
  if (!(await lstat(dir)).isDirectory()) throw Error('配音包目录无效');
  const bytes = await plainFile(join(dir, 'manifest.json'), 8 * 1024 * 1024);
  const parsed = GradeAudioManifestSchema.safeParse(JSON.parse(bytes.toString('utf8')));
  if (!parsed.success) throw Error('已审配音清单无效，' + parsed.error.issues[0].message);
  if (parsed.data.grade !== grade) throw Error('已审配音与教学包年级不符');
  return { manifest: parsed.data, hash: audioDigest(bytes) };
}

type Entry = GradeAudioManifest['items'][number];

// 家长打开详情时每五秒轮询一次，不能每次都去读整册数百 MB。只记这次服务中实际核对失败的安装目录，
// 不记孩子听过的内容。同步复核通过后消除提示，换册、换音色或换版本不沿用旧提示。
const damaged = new Set<string>();
export const audioNeedsRepair = (root: string, hash: string) => damaged.has(join(root, GRADE_AUDIO_DIR, hash));
export const audioRepaired = (root: string, hash: string) => damaged.delete(join(root, GRADE_AUDIO_DIR, hash));
function unavailable(dir: string) {
  damaged.add(dir);
  return null;
}

export async function verifiedClip(dir: string, item: Entry) {
  const hash = item.sha256;
  const bytes = await plainFile(join(dir, hash + '.mp3'), gradeAudioClipLimit(item));
  if (!gradeAudioClipFits(item, bytes.length)) throw Error('已审录音大小或时间轴无效');
  if (audioDigest(bytes) !== hash) throw Error('已审录音摘要不符');
  if (!independentFrames(bytes)) throw Error('已审录音需要独立的 MP3 帧');
  return bytes;
}

export async function readAudioPack(dir: string, grade: number): Promise<{ manifest: GradeAudioManifest; hash: string }> {
  const result = await audioManifest(dir, grade);
  const hashes = new Set(result.manifest.items.map(r => r.sha256));
  const names = await readdir(dir);
  if (names.some(name => name !== 'manifest.json' && !(name.endsWith('.mp3') && hashes.has(name.slice(0, -4)))))
    throw Error('已审配音目录包含清单以外的文件');
  const sizes = new Map<string, number>();
  let total = 0;
  for (const item of result.manifest.items) {
    const size = sizes.get(item.sha256);
    if (size !== undefined) {
      if (!gradeAudioClipFits(item, size)) throw Error('共用录音大小或时间轴无效');
      continue;
    }
    const clip = await verifiedClip(dir, item);
    total += clip.length;
    if (total > GRADE_AUDIO_VOLUME_BYTES) throw Error('已审配音超过整包大小上限');
    sizes.set(item.sha256, clip.length);
  }
  return result;
}

// 从已装包恢复播放副本。播放、录像以及按编号取音继续共用现有的 TTS 文件接口。
export async function storePlayback(dir: string, bytes: Buffer) {
  const audio = audioDigest(bytes).slice(0, 24), file = join(dir, audio + '.mp3');
  const existing = await readFile(file).catch(() => null);
  if (!existing?.equals(bytes)) {
    await mkdir(dir, { recursive: true });
    const tmp = file + '.' + randomUUID() + '.tmp';
    await writeFile(tmp, bytes);
    await rename(tmp, file);
  }
  return audio;
}

async function installedAudio(root: string, bookSha256: string | undefined, voice: string) {
  if (!bookSha256) return undefined;
  const installed = await readManifest(root).catch(() => null);
  if (!installed) return undefined;
  const packs = installed.gradeAudio?.filter(p => p.bookSha256 === bookSha256 && p.voice === voice);
  if (packs?.length !== 1 || !/^[a-f0-9]{64}$/.test(packs[0].hash)) return undefined;
  const pack = packs[0];
  const dir = join(root, GRADE_AUDIO_DIR, pack.hash);
  const verified = await audioManifest(dir, pack.grade ?? installed.teachingPack.grade).catch(() => null);
  if (!verified) return unavailable(dir);
  const { manifest, hash } = verified;
  if (hash !== pack.hash || manifest.bookSha256 !== bookSha256 || manifest.voice !== voice ||
      manifest.revision !== pack.revision || manifest.items.length !== pack.count) return unavailable(dir);
  return { dir, manifest };
}

/** 未收录返回 undefined。命中但校验失败返回 null，避免重新取到被更正的旧配音。 */
export async function approvedTrack(ws: Pick<Workspace, 'root' | 'dirs'>, bookSha256: string | undefined,
  voice: string, scene: 'dictation' | 'say' | 'read' | 'prose', request: unknown[],
  fitsReading?: (entry: Extract<Entry, { scene: 'read' }>) => boolean) {
  const pack = await installedAudio(ws.root, bookSha256, voice);
  if (!pack) return pack;
  const key = audioDigest(JSON.stringify(request));
  const item = pack.manifest.items.find(r => 'scene' in r && r.scene === scene && r.requestSha256 === key);
  if (!item || !('scene' in item)) return undefined;
  if (item.scene === 'read' && fitsReading && !fitsReading(item)) return unavailable(pack.dir);
  const bytes = await verifiedClip(pack.dir, item).catch(() => null);
  if (!bytes) return unavailable(pack.dir);
  const audio = await storePlayback(ws.dirs.tts, bytes);
  return { file: join(ws.dirs.tts, audio + '.mp3'), audio, end: bytes.length / 480 * 24,
    ...(item.scene === 'read' && item.turns ? { turns: item.turns } : {}),
    times: item.scene === 'read' ? item.times : undefined, cue: item.scene === 'dictation' ? item.cue : undefined };
}

/** 空表表示没有适用的已审项。命中后录音损坏则返回 null，阻止旧错音顶替，由 doctor 提示修复。 */
export async function approvedClips(root: string, bookSha256: string | undefined, voice: string,
  table: string, label: string, words: string[][], only: number | null): Promise<Map<number, Buffer> | null> {
  const matches = new Map<number, Buffer>();
  const pack = await installedAudio(root, bookSha256, voice);
  if (!pack) return pack === null ? null : matches;
  const { dir, manifest } = pack;
  const group = audioDigest(JSON.stringify([table, label, words]));
  for (const r of manifest.items) {
    if ('scene' in r || r.groupSha256 !== group || r.table !== table || r.label !== label ||
        (only !== null && r.index !== only) || words[r.index]?.[0] !== r.text || words[r.index][1] !== r.py) continue;
    const bytes = await verifiedClip(dir, r).catch(() => null);
    if (!bytes) return unavailable(dir);
    matches.set(r.index, bytes);
  }
  return matches;
}
