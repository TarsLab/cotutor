/**
 * 检查数学作业和 pack 干跑共用的只读取材。课本只作参考，不改变作业本的底页、书签或课本话题。
 * 发给老师的只有出处、讲法名和作者备课的几句。原讲稿用于检索，可能有整道题的答案。
 */
import { bookLesson } from '../../board/lesson-fit.ts';
import { bookCut, bookPageAt, bookSheets } from '../../chalk/index.ts';
import { generationId } from '../../memory/textbook-disk.ts';
import { bookMethods, questionText } from '../../memory/textbook-questions.ts';
import { matchHomework, type HomeworkClue, type ReadingPlace } from '../../scenes/math-homework.ts';
import type { ActivityRun, BookIndex, ContextPack, Workspace } from '../../schema/index.ts';
import { lastSpot } from '../journal/book-last.ts';
import type { RunSources } from '../journal/store.ts';

async function recentPlace(ws: Workspace, index: BookIndex, now: Date) {
  const spot = await lastSpot(ws, index.file);
  if (!spot?.at || (spot.source && spot.source !== index.sha256)) return;
  const age = now.getTime() - Date.parse(spot.at);
  if (!(age >= 0 && age <= 14 * 86400_000)) return;
  const at = bookLesson(index, spot.entry ?? spot.title);
  if (!at?.entry || at.title !== spot.title || !at.pages.length) return;
  const page = spot.view ? bookPageAt(bookSheets(at.pages, undefined, bookCut(index.pages)), (spot.view[1] + spot.view[3]) / 2)
    : at.pages.length === 1 ? at.pages[0].n : undefined;
  const printed = at.pages.find(p => p.n === page)?.printed;
  const place: ReadingPlace = { pages: at.entry.pages, page };
  return { place, line: `最近翻到《${index.title}》〈${at.title}〉${printed && printed > 0 ? '第' + printed + '页' : ''}，只记翻阅位置。` };
}

export async function attachHomeworkMethods(ws: Workspace, pack: ContextPack, opts: {
  index: BookIndex; mark?: number; at: Date; activity?: ActivityRun | null; speech: string;
  photos?: readonly HomeworkClue[]; pending?: boolean; notes?: ContextPack['notes'];
}): Promise<RunSources['bookMethods']> {
  const { index, mark, activity, at, speech, photos, pending } = opts;
  if (index.layout !== 'math' || !index.sha256) return;
  const recent = await recentPlace(ws, index, at);
  if (recent) pack.readingPosition = recent.line;
  const generation = generationId(index);
  if (!generation) return;
  const scope = [activity?.params.范围, activity?.params.重点].filter(Boolean).join('。');
  // 续话题的家长要求也生效，即使这一轮不再发笔记原文。只用它排除还没学的讲法。
  const restrictions = (opts.notes ?? pack.notes)?.filter(n => n.role === 'profile' || n.role === 'entry').map(n => n.text).join('。');
  const methods = await bookMethods(index);
  const matches = matchHomework(index, methods, { mark, reading: recent?.place, speech, scope, restrictions, photos, pending });
  const lines: string[] = [], sources: NonNullable<RunSources['bookMethods']> = [];
  for (const { item, why, provisional } of matches) {
    const { page, zone, method, name, prep } = item;
    const printed = index.pages.find(p => p.n === page)?.printed;
    if (!printed || printed < 1 || !await questionText(ws.root, index, page, zone)) continue;
    const note = provisional ? '照片尚在认字，仅按进度备选，先核对原图。' : mark && page > mark ? '题目涉及书签以后的内容，先确认学过。' : '';
    const detail = prep ? `练${prep.goal}，适合${prep.when}，需${prep.needs}。${prep.hint}。${prep.stop}。` : '';
    lines.push(`${note}《${index.title}》第${printed}页「${name}」。${detail}`);
    sources.push({ file: index.file, source: index.sha256, generation, page, printed, zone, method, name, why });
  }
  if (!lines.length) return;
  pack.bookMethods = lines;
  return sources;
}
