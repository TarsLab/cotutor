/**
 * 复习课的图表结构。讲解、原书位置校验、独立答卷共用从 1 开始的行列号。
 * 一个表格位置可含两段手写，书上预印的例子不占用交卷序号。
 */
export const studyTasks = ['bands', 'symbols', 'history', 'recall', 'triangle', 'divisionTable', 'hideCell'] as const;
export type StudyTask = typeof studyTasks[number];
export const bandSizes = [2, 4, 8, 16] as const;
export const triangleCells = [[7, 4], [8, 3], [8, 5], [9, 4]] as const;

export function divisionPrinted(row: number, col: number) {
  return row + col <= 5 || (row === 6 && col === 5);
}
export function divisionCell(row: number, col: number) {
  return row * col + '÷' + col;
}
export function divisionPositions() {
  const cells: [number, number][] = [];
  for (let r = 1; r <= 9; r++) for (let c = 1; c <= 9; c++) if (!divisionPrinted(r, c)) cells.push([r, c]);
  return cells;
}
