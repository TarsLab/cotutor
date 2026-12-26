/**
 * 数学课本的原页笔迹、写字格。孩子没叫过老师也要能找回，独立于话题存入 book-ink/<原件指纹>/<PDF 页>.json。
 * 课里坐标是几张纸连起来的，落盘时减掉页顶。只写动过的纸和格，几节课同时写同一页时保留另一节课追加的笔。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { inkSheet, lessonPage } from '../../board/lesson.ts';
import { withWritingActivities } from '../../memory/textbook-activities.ts';
import { projectCell } from '../../schema/book-explore-work.ts';
import { mathSource } from '../../schema/book-squares.ts';
import { StoredBookInkSchema, type StoredBookInk, type BookInk, type Lesson, type LessonPage, type PageSource } from '../../schema/index.ts';
import { receiptCells } from './book-grade-rules.ts';

type Book = Extract<PageSource, { kind: 'book' }>;
type Paper = Extract<LessonPage, { kind: 'book' }>;
const pending = new Map<string, Promise<void>>();
const empty = (): BookInk => ({ ink: [], cells: {} });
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

/** 恢复笔迹和勋章都等本页前一次保存完成。单页读不到时保留其他页。 */
export async function readSheet(root: string, source: string, n: number): Promise<StoredBookInk> {
  const file = pathOf(root, source, n);
  await pending.get(file)?.catch(() => {});
  return read(file).catch(() => empty());
}

export async function readBookInk(root: string, page: Book): Promise<BookInk> {
  const book = page.notebook, out = empty();
  if (!book) return out;
  const sheets = await Promise.all(page.pages.map(n => readSheet(root, book.source, n)));
  sheets.forEach((sheet, i) => {
    out.ink.push(...shift(sheet.ink, book.tops[i]));
    Object.assign(out.cells, sheet.cells);
  });
  if (book.unitStart && !page.pages.includes(book.unitStart)) {
    const shared = await readSheet(root, book.source, book.unitStart);
    for (const [key, ink] of Object.entries(shared.cells))
      if (projectCell(key, book.unitStart)) out.cells[key] = ink;
  }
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

/** lessonStep 保留未动笔画的对象。擦掉中间一笔时，后面的笔可能已被另一节课擦掉，不能重新追加。 */
function revise(stored: BookInk['ink'], before: BookInk['ink'], after: BookInk['ink']) {
  const result = stored.slice(), was = new Set(before), kept = new Set(after);
  for (const stroke of before) {
    if (kept.has(stroke)) continue;
    const i = result.findIndex(s => s.length === stroke.length && s.every(([x, y], j) =>
      x === stroke[j][0] && Math.abs(y - stroke[j][1]) < .001));
    if (i >= 0) result.splice(i, 1);
  }
  return result.concat(after.filter(stroke => !was.has(stroke)));
}

async function writeChanges(root: string, old: Paper, page: Paper) {
  const book = page.notebook!, a = old.kid, b = page.kid;
  if (a.ink === b.ink && a.cells === b.cells) return;
  // 子课的原页列表不含单元首页。只合并改动的作品格，不允许借此改写首页上的原笔、答卷或批改凭据。
  const owner = book.unitStart;
  if (owner && !page.pages.includes(owner)) {
    const edits = Object.keys({ ...a.cells, ...b.cells })
      .filter(key => projectCell(key, owner) && a.cells?.[key] !== b.cells?.[key]);
    if (edits.length) await updateSheet(root, book.source, owner, stored => {
      for (const key of edits) {
        const value = b.cells?.[key];
        if (value) stored.cells[key] = value;
        else delete stored.cells[key];
      }
      return true;
    });
  }
  await Promise.all(page.pages.map(async (n, i) => {
    const cells = Object.keys({ ...a.cells, ...b.cells })
      .filter(id => id.startsWith(n + '.') && a.cells?.[id] !== b.cells?.[id]);
    const here = (s: BookInk['ink'][number]) => inkSheet(page, s[0][1]) === n;
    const before = a.ink.filter(here), after = b.ink.filter(here);
    if (!cells.length && before.length === after.length && before.every((s, j) => s === after[j])) return;
    const save = () => updateSheet(root, book.source, n, stored => {
      stored.ink = shift(revise(shift(stored.ink, book.tops[i]), before, after), -book.tops[i]);
      for (const key of cells) {
        const value = b.cells?.[key];
        // 依赖同一份笔迹的凭据一起撤回，独立的格子保留。
        if (stored.accepted && JSON.stringify(stored.cells[key]) !== JSON.stringify(value)) {
          for (const id of mathSource(book.source) ? receiptCells(n, key, stored.accepted) : [key]) {
            delete stored.accepted[id];
            delete stored.acceptedHelp?.[id];
            delete stored.openAnswers?.[id];
          }
        }
        if (value) stored.cells[key] = value;
        else delete stored.cells[key];
      }
      return true;
    });
    if (cells.length && mathSource(book.source)) await withWritingActivities(root, book.source, n, save);
    else await save();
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
