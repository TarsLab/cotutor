/** 会员命令的本地文件读写。临时文件放在原文件旁边，改名时即使 vault 在另一块盘也能原子替换。 */
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const missing = (e: unknown): boolean => (e as NodeJS.ErrnoException).code === 'ENOENT';
export async function readOptional(file: string): Promise<unknown | undefined> {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (e) { if (missing(e)) return undefined; throw e; }
}
export async function fileStat(file: string) {
  try { return await lstat(file); } catch (e) { if (missing(e)) return null; throw e; }
}
export async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(tmp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(tmp, file);
  } finally { await rm(tmp, { force: true }); }
}
