/** 整册脚本、教具和动景共用的内容缓存。只给缺失或损坏的对象取短链，验完字节才替换旧文件。 */
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GUIDE_FILE_BATCH } from '../schema/textbook-guides.ts';
import type { ReceiveGuideClip } from './textbook-guide-audio.ts';

type File = { sha256: string; bytes: number };
const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');

export async function object(file: string, ref: File) {
  const stat = await lstat(file).catch(() => undefined);
  if (!stat?.isFile() || stat.size !== ref.bytes) return;
  const data = await readFile(file);
  if (digest(data) === ref.sha256) return data;
}

export async function cacheFiles(dir: string, files: Map<string, File>, receive: ReceiveGuideClip) {
  await mkdir(dir, { recursive: true });
  if (!(await lstat(dir)).isDirectory()) throw new Error('随书对象目录无效');
  const missing: [string, File][] = [];
  for (const [name, ref] of files) if (!await object(join(dir, name), ref)) missing.push([name, ref]);
  for (let i = 0; i < missing.length; i += GUIDE_FILE_BATCH) {
    const batch = missing.slice(i, i + GUIDE_FILE_BATCH);
    await receive.prepare?.(batch.map(([, ref]) => ref));
    for (const [name, ref] of batch) {
      const data = await receive(ref);
      if (data.length !== ref.bytes || digest(data) !== ref.sha256) throw new Error('随书文件下载校验失败');
      const tmp = join(dir, randomUUID() + '.tmp');
      try { await writeFile(tmp, data, { flag: 'wx' }); await rename(tmp, join(dir, name)); }
      finally { await rm(tmp, { force: true }); }
    }
  }
}
