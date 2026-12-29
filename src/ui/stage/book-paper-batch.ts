/**
 * 自己写总是交同一道题。卷面包含全部位置，待批清单只列有新笔迹的答案。
 * 同一行能有多种合法搭配时带上关联的旧笔，防止混用不同次作答的凭据。
 */
import { rowPolicy } from '../../schema/book-row-policy.ts';
import { hasQuestionPair } from '../../schema/book-activity.ts';
import type { GradeItem } from './book-square-grade.ts';

export function collectAnswers(zone: string, groups: string[][], passed: string[], retry: string[],
  answer: (id: string) => GradeItem['strokes'], legacy?: Parameters<typeof rowPolicy>[2]) {
  const reviewed = new Set([...passed, ...retry]);
  const missing: string[] = [], items: GradeItem[] = [];
  let waiting: string | undefined, nearby: string | undefined;
  for (const cells of groups) {
    const written: GradeItem[] = [];
    for (const cell of cells) {
      const strokes = answer(cell);
      if (!strokes.length) missing.push(cell);
      else written.push({ cell, strokes });
    }
    const fresh = written.filter(s => !reviewed.has(s.cell));
    if (!fresh.length) continue;
    // 自拟问题单独出现时没有唯一答数。其余完整的小问照常交给老师。
    if (hasQuestionPair(zone, cells[0]) && written.length !== cells.length) {
      waiting ??= written[0].cell === cells[0] ? '还要写下这个问题的答数。' : '还要写下这个答数对应的问题。';
    } else {
      // 老师说「第二幅还差加法」时，应定位同一幅的横线，即使第一幅还是空的。
      nearby ??= cells.find(id => missing.includes(id));
      items.push(...(rowPolicy(zone, cells[0], legacy) ? written : fresh));
    }
  }
  return { items, missing, waiting, nearby };
}

/** 记住已提交但未通过的原笔，避免反复送批。只有落笔重写时才替换。 */
export function afterHandIn(items: GradeItem[], passed: string[], previous: string[], corrections?: string[]) {
  const retry = previous.filter(id => !passed.includes(id));
  const missed = items.map(item => item.cell).filter(id => !passed.includes(id));
  const next = corrections?.find(id => missed.includes(id)) ?? missed[0];
  return { next, retry: [...new Set([...retry, ...missed])] };
}
