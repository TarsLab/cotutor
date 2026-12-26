/**
 * 数卡比大小先按个位靠右，找从高位起第一处不同。排队时记原卡位置，
 * 讲稿只给原来的一组数和方向，逐次落点、示范与核对按同一组条件计算。
 */
import type { ExploreTool } from './book-explore-source.ts';

export type RankTool = Extract<ExploreTool, { kind: 'rank' }>;
export const cardX = (count: number, i: number) => 400 + (i - (count - 1) / 2) * Math.min(248, 748 / count);
export const digitX = (column: number) => 517 - 88 * column;
export function validRank(t: RankTool) {
  return t.mode === 'compare' ? t.numbers.length === 2 : new Set(t.numbers).size === t.numbers.length;
}
export function rankFacts(t: RankTool) {
  const [a, b] = t.numbers;
  const width = Math.max(String(a).length, String(b).length);
  const first = String(a).padStart(width, ' '), second = String(b).padStart(width, ' ');
  const unequal = [...first].findIndex((c, i) => c !== second[i]);
  const place = unequal === -1 ? -1 : width - 1 - unequal;
  const sign = a === b ? '=' : a > b ? '>' : '<';
  const order = t.numbers.map((_, i) => i).sort((i, j) => (t.numbers[i] - t.numbers[j]) * (t.mode === 'descending' ? -1 : 1));
  const values = order.map(i => t.numbers[i]);
  const demo = t.mode === 'compare' ? a + (a === b ? '＝' : a > b ? '＞' : '＜') + b : values.join(t.mode === 'ascending' ? '＜' : '＞');
  return { order, values, first, second, width, place, sign, demo };
}
