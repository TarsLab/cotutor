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

export const gridSizes = [...Array<number>(9).fill(8), 2, 3];
export const productRows = gridSizes.length;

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
