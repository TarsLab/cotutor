/**
 * 复习课的图表结构。讲解、原书位置校验、独立答卷共用从 1 开始的行列号。
 * 一个表格位置可含两段手写，书上预印的例子不占用交卷序号。
 */
import type { StudyMaterial } from './book-study-source.ts';
export const studyTasks = ['bands', 'symbols', 'history', 'recall', 'triangle', 'divisionTable', 'hideCell'] as const;
export type StudyTask = typeof studyTasks[number];
export type Cell = [row: number, col: number];
export const offset = ([r, c]: Cell) => (r - 1) * 9 + c - 1;

export function symbolValues({ factor, products, sums }: { factor: number; products: number[]; sums: number[] }) {
  const left = products[0] / factor, right = sums[0] / 2;
  return [left, products[1] / left, right, sums[1] - right];
}

export function divisionPrinted({ printed }: { printed: Cell[] }, row: number, col: number) {
  return printed.some(([r, c]) => r === row && c === col);
}
export function neighbors([r, c]: Cell): Cell[] {
  return [[r, c - 1], [r, c + 1], [r - 1, c], [r + 1, c]];
}
// 两个起手动作后每个空占一问，接下来才到整表观察。
export const overview = (m: StudyMaterial['divisionTable']) => 2 + 81 - m.printed.length;

export function divisionCell(row: number, col: number) {
  return row * col + '÷' + col;
}
export function divisionPositions(m: StudyMaterial['divisionTable']) {
  const cells: [number, number][] = [];
  for (let r = 1; r <= 9; r++) for (let c = 1; c <= 9; c++) if (!divisionPrinted(m, r, c)) cells.push([r, c]);
  return cells;
}
