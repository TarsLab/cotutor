/**
 * 课本的原页笔迹、写字格。孩子没叫过老师也要能找回，独立于话题存入 book-ink/<原件指纹>/<PDF 页>.json。
 * 课里坐标是几张纸连起来的，落盘时减掉页顶。只写动过的纸和格，几节课同时写同一页时保留另一节课追加的笔。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { inkSheet, lessonPage } from '../../board/lesson.ts';
import { withAnswerActivities, withWritingActivities } from '../../memory/textbook-activities.ts';
import { projectCell } from '../../schema/book-explore-work.ts';
import { StoredBookInkSchema, type StoredBookInk, type BookInk, type BookSave, type Lesson, type LessonPage, type PageSource } from '../../schema/index.ts';
import { answerBases, answerGeneration, answerScopes, editAnswer, withAnswerGeneration } from './book-answer.ts';
import type { AnswerEdit } from '../../schema/book-answer.ts';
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
  if (page.layout === 'math') {
    const maps = await withAnswerActivities(root, book.source, page.pages, generation =>
      page.pages.map((n, i) => answerBases(answerScopes(book.source, n, generation), sheets[i])));
    if (maps.some(m => Object.keys(m).length)) out.answerBases = Object.assign({}, ...maps);
  }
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

// 只在续课或安装代变化后恢复作答格。回看仍用原快照，纸页圈画和其他格不变。
export async function resumeAnswerInk(root: string, lesson: Lesson) {
  const p = lessonPage(lesson);
  if (p?.kind !== 'book' || !p.notebook || p.layout !== 'math') return lesson;
  const { cells, answerBases } = await readBookInk(root, p);
  if (!answerBases && !p.kid.answerBases) return lesson;
  const current = { ...p.kid.cells };
  for (const id of Object.keys({ ...p.kid.answerBases, ...answerBases })) {
    if (cells[id]) current[id] = cells[id];
    else delete current[id];
  }
  const kid = { ...p.kid, cells: current, answerBases };
  return { ...lesson, pages: lesson.pages.map(x => x === p ? { ...p, kid } : x) };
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

async function writeChanges(root: string, old: Paper, page: Paper, edit?: AnswerEdit, receipt?: BookSave) {
  const book = page.notebook!, a = old.kid, b = page.kid;
  if (a.ink === b.ink && a.cells === b.cells) return;
  const bases = { ...a.answerBases };
  if (edit) {
    const ids = Object.keys({ ...a.cells, ...b.cells }).filter(id => a.cells?.[id] !== b.cells?.[id]);
    if (ids.length !== 1 || !page.pages.includes(Number(ids[0].split('.')[0])) ||
        bases[ids[0]]?.scope !== edit.scope) throw Error('编辑与当前课页不符');
  }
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
    const save = async () => {
      const generation = cells.length && page.layout === 'math' ? await answerGeneration(root, book.source) : undefined;
      const scopes = cells.length && page.layout === 'math' ? answerScopes(book.source, n, generation) : undefined;
      return updateSheet(root, book.source, n, stored => {
        // 重试时临时话题还在上一笔，但这一页可能已写成。整组跨页擦除也逐页确认。
        if (receipt) {
          const previous = stored.recentSaves?.find(r => r.id === receipt.id);
          if (previous) {
            if (previous.digest !== receipt.digest) throw Error('原页保存编号与笔迹不符');
            return false;
          }
          stored.recentSaves = [...(stored.recentSaves ?? []), receipt].slice(-8);
        }
        stored.ink = shift(revise(shift(stored.ink, book.tops[i]), before, after), -book.tops[i]);
        for (const key of cells) {
          const value = b.cells?.[key];
          const scope = scopes?.get(key), previous = stored.answerEdits?.[key];
          if (scope) bases[key] = editAnswer(stored, key, scope, value ?? [], edit);
          else if (edit || bases[key]) throw Error('答格已切换');
          // 依赖同一份笔迹的凭据一起撤回，独立的格子保留。
          if ((stored.accepted || stored.review) && (previous?.revision !== stored.answerEdits?.[key]?.revision ||
              JSON.stringify(stored.cells[key]) !== JSON.stringify(value))) {
            for (const id of receiptCells(n, key)) {
              delete stored.accepted?.[id];
              delete stored.review?.[id];
              delete stored.acceptedHelp?.[id];
              delete stored.openAnswers?.[id];
            }
          }
          if (value) stored.cells[key] = value;
          else delete stored.cells[key];
        }
        return true;
      });
    };
    const write = () => withWritingActivities(root, book.source, n, save);
    if (edit && cells.length) await withAnswerGeneration(root, book.source, write);
    else if (cells.length && page.layout === 'math') await write();
    else await save();
  }));
  return edit ? bases : undefined;
}

/** 和课状态共用更新队列。换课先取原页，老师的批注、手势和圈的待交状态都不会带去新话题。 */
export async function syncBookInk(root: string, before: Lesson, after: Lesson, edit?: AnswerEdit): Promise<Lesson> {
  const p = lessonPage(after), old = lessonPage(before);
  if (p?.kind !== 'book' || !p.notebook) return after;
  if (old?.kind !== 'book' || old.id !== p.id || old.notebook?.source !== p.notebook.source) {
    const notes = await readBookInk(root, p);
    const kid = { ...p.kid, ...notes, noted: true, rings: [], inkRingIds: undefined, erased: undefined };
    return { ...after, pages: after.pages.map(x => x === p ? { ...p, kid } : x) };
  }
  const receipt = after.lastBookSave?.id === before.lastBookSave?.id ? undefined : after.lastBookSave;
  const answerBases = await writeChanges(root, old, p, edit, receipt);
  if (answerBases) return { ...after, pages: after.pages.map(x => x === p ? { ...p, kid: { ...p.kid, answerBases } } : x) };
  return after;
}
