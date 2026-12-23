/**
 * 整理复习的知识图和乘法表。题号串讲用观察顺序，书写位置按纸上的行列排。
 * 一张答卷可以同时含原书格和附页，同一对乘数只列一次，避免交换后再抄一遍。
 */
import type { CompiledActivity } from './book-activity.ts';

export const connectionTasks = ['network', 'dots', 'priceMap', 'desks', 'compass', 'route', 'buttons', 'products'] as const;
export type ConnectionTask = typeof connectionTasks[number];
export type ConnectionPlan = Extract<CompiledActivity, { layout: 'connections' }>;
export function productCells() {
  const positions: [number, number][] = [];
  for (let r = 1; r <= 9; r++) for (let c = 1; c <= 9; c++) if (r !== c) positions.push([r, c]);
  return positions;
}
export function productPairs() {
  const pairs: [number, number][] = [];
  for (let b = 1; b <= 9; b++) for (let a = 1; a <= b; a++) pairs.push([a, b]);
  return pairs;
}

export const productRows = 9 + 2; // 大表九行，另有两张缺角小表。
export const printedProductCount = 72 + 2 + 3;
export const productGroupSizes = [
  ...Array<number>(9).fill(8), 2, 3, ...productPairs().map(([a, b]) => a === b ? 1 : 2),
];
const starts: Record<ConnectionTask, number> = {
  network: 9, dots: 8, priceMap: 7, desks: 8, compass: 7, route: 6, buttons: 5, products: 16,
};
export function connectionFields(task: ConnectionTask) {
  const indices = (at: number, n: number) => Array.from({ length: n }, (_, i) => at + i);
  return Array.from({ length: starts[task] }, (_, i) => {
    if (task !== 'products') return [];
    if (i >= 1 && i <= 9) return indices((i - 1) * 8, 8);
    if (i === 12) return [72, 73];
    if (i === 13) return [74, 75, 76];
    if (i === 15) return indices(printedProductCount, 81);
    return [];
  });
}
