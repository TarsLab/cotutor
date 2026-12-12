/** 家庭分块的当前目录。导入先在同盘写完一整代，再原子切换 current；读者可读完刚打开的一代。 */
import { mkdir, readFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { BookIndex } from '../schema/index.ts';

export const vaultZonesDir = (books: string, sha: string): string => join(books, '.zones', sha);
export const indexGeneration = new WeakMap<BookIndex, string>();

export async function activeZoneDir(root: string): Promise<string> {
  const id = await readFile(join(root, '.current'), 'utf8').catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return '';
    throw e;
  });
  if (!id) return root;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) throw new Error('分块安装记录无效');
  return join(root, '.packages', id);
}

/** SQLite 的文件锁由系统在进程退出时释放。等待时让出事件循环，CLI 和正在运行的工作台可以共用。 */
export async function withZoneWrite<T>(root: string, write: () => Promise<T>): Promise<T> {
  if (!['.zones', 'textbook-zones'].includes(basename(dirname(root)))) return write();
  return withFileLock(join(dirname(root), '.locks', basename(root) + '.sqlite'), write);
}

/** 本地制作目录与家庭目录共用的跨进程锁，文件系统里只发布已经写完的数据。 */
export async function withFileLock<T>(file: string, write: () => Promise<T>): Promise<T> {
  await mkdir(dirname(file), { recursive: true });
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  try {
    for (let attempt = 0;; attempt++) {
      try { db.exec('BEGIN IMMEDIATE'); break; }
      catch (e) {
        if ((e as {errcode?: number}).errcode !== 5 || attempt >= 600) throw e;
        await delay(50);
      }
    }
    return await write();
  } finally { db.close(); }
}

/** 分块安装目录与机器缓存分开，旧 vault 保留作首次安装的底稿。 */
export const installedZonesDir = (workspace: string, sha256: string) => join(workspace, 'textbook-zones', sha256);
export const guideObjectsDir = (workspace: string, sha256: string) => join(workspace, 'textbook-guides', sha256);
export const generationId = (index: BookIndex) => {
  const dir = indexGeneration.get(index);
  return dir && basename(dirname(dir)) === '.packages' && /^[0-9a-f]{64}$/.test(basename(dirname(dirname(dir)))) ? basename(dir) : undefined;
};
