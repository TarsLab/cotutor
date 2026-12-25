/**
 * 每册一条「学到这儿」的线，存在孩子 workspace 的 learned/<PDF 全文 SHA-256>.json。规则在 src/schema/learned.ts。
 * 写入有两处:自动来的线索(noteClue)、孩子在改线的那一页点的(setLearned)。老师、首页和课本只读。
 */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { BookIndex } from '../schema/textbook.ts';
import { LearnedSchema, NO_LINE, stepLearned, type Learned, type LearnedClue, type LearnedPlace } from '../schema/learned.ts';
import { withFileLock } from './textbook-disk.ts';

function learnedFile(root: string, source: string): string {
  if (!/^[0-9a-f]{64}$/.test(source)) throw new Error('教材缺少全文指纹');
  return join(root, 'learned', source + '.json');
}

/** 这个家庭画过线没有。没画过的，不必为它解析整册 PDF */
export async function hasLearned(root: string): Promise<boolean> {
  return stat(join(root, 'learned')).then(s => s.isDirectory(), () => false);
}

/** 这一册的线。没画过 = 没有线 */
export async function readLearned(root: string, source: string): Promise<Learned> {
  try { return LearnedSchema.parse(JSON.parse(await readFile(learnedFile(root, source), 'utf8'))); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return NO_LINE;
    throw e;
  }
}

/** 两台设备、几条线索前后脚到，排队改同一份。 */
async function change(root: string, source: string, edit: (old: Learned) => Learned): Promise<Learned> {
  const file = learnedFile(root, source);
  return withFileLock(file + '.sqlite', async () => {
    const old = await readLearned(root, source), next = edit(old);
    if (next === old) return old;
    const temp = file + '.' + randomUUID();
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(temp, JSON.stringify(next) + '\n');
      await rename(temp, file);
    } finally { await rm(temp, { force: true }); }
    return next;
  });
}

/** 来了一条线索，该走就走一步 */
export function noteClue(root: string, index: BookIndex, clue: LearnedClue): Promise<Learned> {
  return change(root, index.sha256!, old => stepLearned(index, old, clue));
}

/** 手动改:往前往后都行，后改的算。等着的线索作废，以后只看这一刻之后的事 */
export function setLearned(root: string, source: string, place: LearnedPlace, on: string, now: Date): Promise<Learned> {
  return change(root, source, () => ({ line: { place, by: 'hand', on }, hand: now.toISOString() }));
}
