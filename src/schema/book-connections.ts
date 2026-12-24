/**
 * 整理复习的知识图和乘法表。题号串讲用观察顺序，书写位置按纸上的行列排。
 * 一张答卷可以同时含原书格和附页，同一对乘数只列一次，避免交换后再抄一遍。
 */
import type { CompiledActivity } from './book-activity.ts';
import type { ConnectionMaterial } from './book-study-source.ts';

export const connectionTasks = ['network', 'dots', 'priceMap', 'desks', 'compass', 'route', 'buttons', 'products'] as const;
export type ConnectionTask = typeof connectionTasks[number];
export type ConnectionPlan = Extract<CompiledActivity, { layout: 'connections' }>;
export type Products = ConnectionMaterial['products'];
export function productCells({ columns }: Products) {
  const positions: [number, number][] = [];
  for (let r = 1; r <= 9; r++) for (let c = 1; c <= 9; c++) if (columns[r - 1] !== c) positions.push([r, c]);
  return positions;
}
export function productPairs() {
  const pairs: [number, number][] = [];
  for (let b = 1; b <= 9; b++) for (let a = 1; a <= b; a++) pairs.push([a, b]);
  return pairs;
}

const gridSizes = [...Array<number>(9).fill(8), 2, 3];
export const productRows = gridSizes.length; // 大表九行，另有两张缺角小表。
export const printedProductCount = gridSizes.reduce((n, size) => n + size, 0);
export const productGroupSizes = [...gridSizes, ...productPairs().map(([a, b]) => a === b ? 1 : 2)];
const starts: Record<ConnectionTask, number> = {
  network: 9, dots: 8, priceMap: 7, desks: 8, compass: 7, route: 6, buttons: 5, products: 16,
};
export function connectionFields(task: ConnectionTask) {
  const indices = (at: number, n: number) => Array.from({ length: n }, (_, i) => at + i);
  return Array.from({ length: starts[task] }, (_, i) => {
    if (task !== 'products') return [];
    const row = i <= 9 ? i - 1 : i === 12 || i === 13 ? i - 3 : -1;
    if (row >= 0) return indices(gridSizes.slice(0, row).reduce((n, size) => n + size, 0), gridSizes[row]);
    if (i === 15) return indices(printedProductCount, 81);
    return [];
  });
}

// 题面只保存预印数。示范时按跟学稿选一种排法，交卷时保留能同时满足全部已知数的每种排法。
export function productWindows(given: (number | null)[]) {
  const choices: { r: number; c: number; block: number[]; blanks: string[] }[] = [];
  for (let r = 1; r < 9; r++) for (let c = 1; c < 9; c++) {
    const block = [r * c, r * (c + 1), (r + 1) * c, (r + 1) * (c + 1)];
    if (given.every((v, i) => v === null || v === block[i]))
      choices.push({ r, c, block, blanks: block.filter((_, i) => given[i] === null).map(String) });
  }
  return choices;
}

export function matchesWindow({ block }: ReturnType<typeof productWindows>[number], demo?: string[]) {
  return demo?.length === 2 && demo.every((line, j) =>
    line.trim().split(/\s+/).join(',') === block.slice(2 * j, 2 * j + 2).join(','));
}

// 单个预印角先横看，再竖看，最后填对角。左右翻转和上下翻转共用同一顺序。
export function cornerOrder(given: Products['windows'][1]) {
  const corner = given.findIndex(v => v !== null);
  return [corner ^ 1, corner ^ 2, corner ^ 3];
}
export function buttonTotals({ lines }: ConnectionMaterial['buttons']): [number, number][] {
  const [a, b, c, d] = lines.map(([x, y]) => x + y);
  return [[a, b], [c, d], [a + b, c + d], [a + c, b + d]];
}
