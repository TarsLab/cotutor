/**
 * 一节课的状态落盘(形状在 src/schema/lesson.ts,怎么变在 src/board/lesson.ts):一个话题一份 <date>.<话题>.lesson.json,旁边是板的日志。
 * 改它一律经 updateLesson:同一个文件的改动排成一条链(孩子一秒落两三笔,老师这一轮的动作也在同时落),读 → lessonStep → 写,不丢、不交错。
 * 圈附近的图和笔走同一条写入队列:交了挪到该轮,挤掉、翻走、擦掉就删。读不到状态时当还什么都没铺。
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { inkRingIds, lessonInit, lessonPage } from '../../board/lesson.ts';
import { bookPageOf, oldMathPageCount, oldMathPrefix } from '../../board/lesson-fit.ts';
import { bookIndex } from '../../memory/textbook-pdf.ts';
import type { AnswerEdit } from '../../schema/book-answer.ts';
import { readBookInk, resumeAnswerInk, syncBookInk } from './book-ink.ts';
import { LessonSchema, conversationFiles, type Lesson, type Workspace } from '../../schema/index.ts';

const chains = new Map<string, Promise<unknown>>();

export const lessonFile = (ws: Workspace, tutor: string, date: string, thread: string): string => conversationFiles(ws.dirs.conversations, tutor, date).lesson(thread);

/** 续课时为截短的数学单元补上后几页。只查已安装的索引，不重新拆书或写回旧课。 */
async function restoreBookTail(ws: Workspace, l: Lesson): Promise<Lesson> {
  const p = lessonPage(l);
  if (p?.kind !== 'book' || p.layout !== 'math' || !p.entry || !p.notebook || !oldMathPageCount(p.pages.length)) return l;
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), p.src, 'installed');
  if (index?.layout !== 'math' || index.sha256 !== p.notebook.source) return l;
  const full = bookPageOf({ file: p.src, index }, p.entry);
  if (!full?.notebook || full.id !== p.id || full.entry !== p.entry || !oldMathPrefix(p.pages, full.pages) ||
      p.cut !== full.cut || p.pages.some((_, i) => p.notebook!.tops[i] !== full.notebook!.tops[i])) return l;
  // 前面的页保留课堂现场。后几页可能从别的目录项写过，补笔时仍用整课的页顶坐标。
  const n = p.pages.length;
  const tail = await readBookInk(ws.root, { ...full, pages: full.pages.slice(n),
    notebook: { source: full.notebook.source, tops: full.notebook.tops.slice(n) } });
  const kid = { ...p.kid, ink: [...p.kid.ink, ...tail.ink], inkRingIds: [...inkRingIds(p.kid), ...tail.ink.map(() => null)],
    cells: { ...p.kid.cells, ...tail.cells },
    ...(tail.answerBases && { answerBases: { ...p.kid.answerBases, ...tail.answerBases } }) };
  return { ...l, pages: l.pages.map(x => x === p ? { ...p, pages: full.pages, notebook: full.notebook, kid } : x) };
}

async function load(ws: Workspace, file: string): Promise<Lesson> {
  const text = await readFile(file, 'utf8').catch(() => '');
  if (!text) return lessonInit();
  try {
    const r = LessonSchema.safeParse(JSON.parse(text));
    return r.success ? restoreBookTail(ws, r.data).catch(() => r.data) : lessonInit();
  } catch {
    return lessonInit();
  }
}

/** 这节课现在的样子(等排着的改动写完) */
export async function readLesson(ws: Workspace, tutor: string, date: string, thread: string): Promise<Lesson> {
  const file = lessonFile(ws, tutor, date, thread);
  await chains.get(file)?.catch(() => undefined);
  return load(ws, file);
}

/** 改一次:f 拿到现在的样子、回新的样子(一样就不写);回改完的样子。写不下不抛(丢一次改动不该挡住孩子),回改之前的 */
export function updateLesson(ws: Workspace, tutor: string, date: string, thread: string, f: (l: Lesson) => Lesson, crop?: { id: string; jpeg: Buffer }, edit?: AnswerEdit): Promise<Lesson> {
  const file = lessonFile(ws, tutor, date, thread);
  const next = (chains.get(file) ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      let cur = await load(ws, file);
      // GET 续课不改历史文件。首次从新版答卷收笔时，按当前安装代补齐同一组格。
      if (edit && !Object.values(lessonPage(cur)?.kid.answerBases ?? {}).some(b => b.scope === edit.scope))
        cur = await resumeAnswerInk(ws.root, cur);
      const changed = f(cur);
      if (changed === cur) return cur;
      try {
        const out = await syncBookInk(ws.root, cur, changed, edit);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, JSON.stringify(out));
        await rename(`${file}.tmp`, file);
        const before = lessonPage(cur)?.kid.rings ?? [], after = lessonPage(out)?.kid.rings ?? [];
        const path = conversationFiles(ws.dirs.conversations, tutor, date).ringCrop;
        if (crop && after.some((r) => r.id === crop.id && !r.job)) {
          await writeFile(path(thread, crop.id, true), crop.jpeg).catch(() => {});
        }
        for (const r of before) {
          if (r.job) continue;
          const nextRing = after.find((a) => a.id === r.id);
          if (nextRing?.job) await rename(path(thread, r.id, true), path(nextRing.job, r.id)).catch(() => {});
          else if (!nextRing) await rm(path(thread, r.id, true), { force: true }).catch(() => {});
        }
        return out;
      } catch {
        return cur;
      }
    });
  chains.set(file, next);
  void next.finally(() => { if (chains.get(file) === next) chains.delete(file); });
  return next;
}
