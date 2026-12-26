/** 家庭分块的当前目录。导入先在同盘写完一整代，再原子切换 current；读者可读完刚打开的一代。 */
import { mkdir, readFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { BookIndex } from '../schema/index.ts';

export const vaultZonesDir = (books: string, sha: string): string => join(books, '.zones', sha);
export const indexGeneration = new WeakMap<BookIndex, string>();

// 已经送到浏览器的课页可能在很久后才点下一题。本次服务运行期间都保留用过的安装代。
// 两个入口都同步标记，避免刚读出索引的请求赶在逐文件清理中途拿到残缺的一代。
const usage = new Map<string, 'opened' | 'retired'>();
export function retainGuideGeneration(dir: string) {
  if (usage.get(dir) === 'retired') return false;
  usage.set(dir, 'opened');
  return true;
}
export function retireGuideGeneration(dir: string) {
  if (usage.has(dir)) return false;
  usage.set(dir, 'retired');
  return true;
}

// 单元、录音可能在拿册锁前复用。安装和清理都先拿对象锁，再拿册锁，切换稿子才会等工作台。
export function withGuideObjects<T>(workspace: string, source: string, run: () => Promise<T>) {
  if (!/^[a-f0-9]{64}$/.test(source)) throw new Error('讲稿原件指纹无效');
  return withFileLock(join(workspace, 'textbook-zones', '.locks', source + '.guides.sqlite'), run);
}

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
