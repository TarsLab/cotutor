/**
 * 数学课本的原页笔迹、写字格、题下草稿。孩子没叫过老师也要能找回，独立于话题存入 book-ink/<原件指纹>/<PDF 页>.json。
 * 课里坐标是几张纸连起来的，落盘时减掉页顶。只写动过的纸和格，几节课同时写同一页时保留另一节课追加的笔。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { inkSheet, lessonPage } from '../../board/lesson.ts';
import { pageParts, PIANO_ZONE, PIANO_WORK, SQUARES_SOURCE } from '../../schema/book-squares.ts';
import { StoredBookInkSchema, type StoredBookInk, type BookInk, type Lesson, type LessonPage, type PageSource } from '../../schema/index.ts';

type Book = Extract<PageSource, { kind: 'book' }>;
type Paper = Extract<LessonPage, { kind: 'book' }>;
const piano = pageParts(PIANO_ZONE)[0].cells;
const pending = new Map<string, Promise<void>>();
const empty = (): BookInk => ({ ink: [], drafts: {}, draftStarts: {}, cells: {} });
const shift = (ink: BookInk['ink'], dy: number) => ink.map(s => s.map(([x, y]): [number, number] => [x, y + dy]));
function pathOf(root: string, source: string, n: number) {
  if (!/^[a-f0-9]{64}$/.test(source) || !Number.isSafeInteger(n) || n < 1) throw new Error('课本页无效');
  return join(root, 'book-ink', source, n + '.json');
}

async function read(file: string): Promise<StoredBookInk> {
  const raw = await readFile(file, 'utf8').catch(e => {
    if (e.code === 'ENOENT') return '';
    throw e;
  });
  return raw ? StoredBookInkSchema.parse(JSON.parse(raw)) : empty();
}

export async function readBookInk(root: string, page: Book): Promise<BookInk> {
  const book = page.notebook, out = empty();
  if (!book) return out;
  const sheets = await Promise.all(page.pages.map(async n => {
    const file = pathOf(root, book.source, n);
    await pending.get(file)?.catch(() => {});
    return read(file).catch(() => empty());
  }));
  sheets.forEach((sheet, i) => {
    out.ink.push(...shift(sheet.ink, book.tops[i]));
    Object.assign(out.cells, sheet.cells);
    Object.assign(out.drafts, sheet.drafts);
    Object.assign(out.draftStarts, sheet.draftStarts);
  });
  return out;
}

/** 原页修改和批改结果共用同一条写队列。读图耗时，在进队前完成，进队后再核对原笔。 */
export async function updateSheet(root: string, source: string, n: number, change: (sheet: StoredBookInk) => boolean) {
  const file = pathOf(root, source, n);
  const run = async () => {
    const stored = await read(file);
    if (!change(stored)) return;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(stored));
    await rename(file + '.tmp', file);
  };
  const task = (pending.get(file) ?? Promise.resolve()).then(run, run);
  pending.set(file, task);
  try { await task; } finally { if (pending.get(file) === task) pending.delete(file); }
}

/** 原纸上可追加、撤回最后一笔、清空或恢复。只撤走当时确实看见的笔。 */
function revise(stored: BookInk['ink'], before: BookInk['ink'], after: BookInk['ink']) {
  const result = stored.slice();
  let shared = 0;
  while (shared < before.length && before[shared] === after[shared]) shared++;
  for (const stroke of before.slice(shared)) {
    const i = result.findIndex(s => s.length === stroke.length && s.every(([x, y], j) =>
      x === stroke[j][0] && Math.abs(y - stroke[j][1]) < .001));
    if (i >= 0) result.splice(i, 1);
  }
  return result.concat(after.slice(shared));
}

async function writeChanges(root: string, old: Paper, page: Paper) {
  const book = page.notebook!, a = old.kid, b = page.kid;
  if (a.ink === b.ink && a.cells === b.cells && a.drafts === b.drafts) return;
  await Promise.all(page.pages.map(async (n, i) => {
    const keys = (k: 'cells' | 'drafts') => Object.keys({ ...a[k], ...b[k] })
      .filter(id => id.startsWith(n + '.') && a[k]?.[id] !== b[k]?.[id]);
    const cells = keys('cells'), drafts = keys('drafts');
    const here = (s: BookInk['ink'][number]) => inkSheet(page, s[0][1]) === n;
    const before = a.ink.filter(here), after = b.ink.filter(here);
    if (!cells.length && !drafts.length && before.length === after.length && before.every((s, j) => s === after[j])) return;
    await updateSheet(root, book.source, n, stored => {
      stored.ink = shift(revise(shift(stored.ink, book.tops[i]), before, after), -book.tops[i]);
      for (const key of cells) {
        const value = b.cells?.[key];
        // 琴键算式和两空合成一份答卷。改动任一处都撤回整卷凭据，圈画不影响批改。
        if (stored.accepted && JSON.stringify(stored.cells[key]) !== JSON.stringify(value)) {
          const paper = book.source === SQUARES_SOURCE && (key === PIANO_WORK || piano.includes(key));
          for (const id of paper ? piano : [key]) {
            delete stored.accepted[id];
            delete stored.acceptedHelp?.[id];
          }
        }
        if (value) stored.cells[key] = value;
        else delete stored.cells[key];
      }
      for (const key of drafts) {
        const next = revise(stored.drafts[key] ?? [], a.drafts?.[key] ?? [], b.drafts?.[key] ?? []);
        if (next.length) {
          stored.drafts[key] = next;
          stored.draftStarts[key] = b.draftStarts?.[key] ?? 0;
        } else {
          delete stored.drafts[key];
          delete stored.draftStarts[key];
        }
      }
      return true;
    });
  }));
}

/** 和课状态共用更新队列。换课先取原页，老师的批注、手势和圈的待交状态都不会带去新话题。 */
export async function syncBookInk(root: string, before: Lesson, after: Lesson): Promise<Lesson> {
  const p = lessonPage(after), old = lessonPage(before);
  if (p?.kind !== 'book' || !p.notebook) return after;
  if (old?.kind !== 'book' || old.id !== p.id || old.notebook?.source !== p.notebook.source) {
    const notes = await readBookInk(root, p);
    const kid = { ...p.kid, ...notes, noted: true, rings: [], inkRingIds: undefined, erased: undefined };
    return { ...after, pages: after.pages.map(x => x === p ? { ...p, kid } : x) };
  }
  await writeChanges(root, old, p);
  return after;
}
