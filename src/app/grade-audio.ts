/**
 * 已审配音的文件校验。安装时逐一验收整包，课堂只读当前组，防止更新或磁盘损坏时误用其他教材的录音。
 * 已装目录由 shipped.json 的清单摘要指定，文件名只能由校验过的摘要生成。
 */
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { GradeAudioManifestSchema, type GradeAudioManifest } from '../schema/grade-audio.ts';
import { GRADE_AUDIO_DIR } from '../schema/workspace.ts';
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

export async function verifiedClip(dir: string, hash: string) {
  const bytes = await plainFile(join(dir, hash + '.mp3'), 300000);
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
  for (const hash of hashes) await verifiedClip(dir, hash);
  return result;
}

/** 空表表示没有适用的已审项。命中后录音损坏则返回 null，阻止旧错音顶替，由 doctor 提示修复。 */
export async function approvedClips(root: string, bookSha256: string | undefined, voice: string,
  table: string, label: string, words: string[][], only: number | null): Promise<Map<number, Buffer> | null> {
  const matches = new Map<number, Buffer>();
  if (!bookSha256) return matches;
  const installed = await readManifest(root).catch(() => null);
  if (!installed) return matches;
  const packs = installed.gradeAudio?.filter(p => p.bookSha256 === bookSha256 && p.voice === voice);
  if (packs?.length !== 1 || !/^[a-f0-9]{64}$/.test(packs[0].hash)) return matches;
  const pack = packs[0];
  const dir = join(root, GRADE_AUDIO_DIR, pack.hash);
  const verified = await audioManifest(dir, installed.teachingPack.grade).catch(() => null);
  if (!verified) return null;
  const { manifest, hash } = verified;
  if (hash !== pack.hash || manifest.bookSha256 !== bookSha256 || manifest.voice !== voice ||
      manifest.revision !== pack.revision || manifest.items.length !== pack.count) return null;
  const group = audioDigest(JSON.stringify([table, label, words]));
  for (const r of manifest.items) {
    if (r.groupSha256 !== group || r.table !== table || r.label !== label ||
        (only !== null && r.index !== only) || words[r.index]?.[0] !== r.text || words[r.index][1] !== r.py) continue;
    const bytes = await verifiedClip(dir, r.sha256).catch(() => null);
    if (!bytes) return null;
    matches.set(r.index, bytes);
  }
  return matches;
}
