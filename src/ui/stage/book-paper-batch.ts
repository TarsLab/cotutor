/**
 * 数学答卷按原题顺序收齐未批的新笔。孩子可以跳组，整行相关的除法和括号
 * 要一起核对。之前答对或仍在等孩子订正的笔迹留在题面上，不重复请老师读。
 */
import type { GradeItem } from './book-square-grade.ts';

export type PaperGroup = { index: number; cells: string[]; items: GradeItem[] };

export function collectAnswers(groups: string[][], whole: boolean, passed: string[], retry: string[],
  answer: (id: string) => GradeItem['strokes']): PaperGroup[] {
  const waiting = new Set([...passed, ...retry]);
  return groups.flatMap((cells, index) => {
    const items: GradeItem[] = [];
    for (const cell of cells) {
      if (!whole && waiting.has(cell)) continue;
      const strokes = answer(cell);
      if (strokes.length) items.push({ cell, strokes });
    }
    if (!items.length || (whole && (items.length !== cells.length || cells.every(id => waiting.has(id))))) return [];
    return [{ index, cells, items }];
  });
}

// 先定位交过但未通过的答案，再找未写的空。没有交的组只在翻组时处理。
export function afterHandIn(rows: PaperGroup[], passed: string[], retry: string[]) {
  const submitted = rows.flatMap(row => row.items.map(item => item.cell));
  const missed = submitted.filter(id => !passed.includes(id));
  const remaining = retry.filter(id => !passed.includes(id) && !submitted.includes(id));
  const cells = rows.flatMap(row => row.cells);
  const next = missed[0] ?? cells.find(id => remaining.includes(id)) ?? cells.find(id => !passed.includes(id));
  return { retry: [...remaining, ...missed], next };
}
