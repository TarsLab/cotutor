/** 孩子端课本顶栏的「学到这儿」是唯一写入口，两台设备用版本号确认看到的是同一次标记。老师和阅读器只读。 */
import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import type { BookIndex } from '../schema/textbook.ts';
import { schoolView, SchoolProgressSchema, type SchoolChange, type SchoolProgress } from '../schema/school-progress.ts';
import { withFileLock } from './textbook-disk.ts';

function progressFile(root: string, source: string): string {
  if (!/^[0-9a-f]{64}$/.test(source)) throw new Error('教材缺少全文指纹');
  return join(root, 'school-progress', source + '.json');
}

/** 还没有人标过进度的家庭，口头数学作业无需为查标记解析整册 PDF。 */
export async function hasSchoolProgress(root: string): Promise<boolean> {
  return stat(join(root, 'school-progress')).then(s => s.isDirectory(), (e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return false;
    throw e;
  });
}

export async function readSchoolProgress(root: string, source: string): Promise<SchoolProgress> {
  try { return SchoolProgressSchema.parse(JSON.parse(await readFile(progressFile(root, source), 'utf8'))); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { revision: 0, current: null };
    throw e;
  }
}

/** on = 今天(本地日期)，夹书签时记下。 */
export async function changeSchoolProgress(root: string, index: BookIndex, edit: SchoolChange, on: string) {
  if (index.sha256 !== edit.source) return { status: 409, json: { error: 'book_changed' } };
  if ('mark' in edit && !index.pages.some(p => p.n === edit.mark.page)) return { status: 400, json: { error: 'unknown_page' } };
  const file = progressFile(root, edit.source);
  return withFileLock(file + '.sqlite', async () => {
    const old = await readSchoolProgress(root, edit.source);
    if (old.revision !== edit.revision) return { status: 409, json: { error: 'progress_changed' } };
    let next: SchoolProgress;
    if ('mark' in edit) {
      if (old.current?.page === edit.mark.page) return { status: 200, json: schoolView(index, old) };
      next = { revision: old.revision + 1, current: { page: edit.mark.page, on }, previous: old.current };
    } else {
      if (old.previous === undefined) return { status: 200, json: schoolView(index, old) };
      next = { revision: old.revision + 1, current: old.previous };
    }
    const temp = file + '.' + randomUUID();
    try {
      await writeFile(temp, JSON.stringify(next) + '\n');
      await rename(temp, file);
    } finally { await rm(temp, { force: true }); }
    return { status: 200, json: schoolView(index, next) };
  });
}
