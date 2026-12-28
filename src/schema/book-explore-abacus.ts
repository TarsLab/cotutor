/**
 * 十三档算盘每档二上五下。每排从靠梁的一颗编号，拨动一颗时与梁之间的珠子一起动。
 * 自由操作允许五颗下珠和一颗上珠两种表示，满十后可以整理为相邻档上的一颗。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';
import { readNumber, rodsAt, rodValue } from './book-explore-place.ts';

export type AbacusTool = Extract<ExploreTool, { kind: 'abacus' }>;
export type Column = { upper: number; lower: number };
export type Half = keyof Column;
export type BeadMove = { place: number; half?: Half; count: number };
export const abacusX = (column: number) => 730 - 55 * column;
export const beadY = (half: Half, index: number, active: boolean) =>
  half === 'upper' ? (active ? 121 : 78) - (index - 1) * 19 : (active ? 165 : 216) + (index - 1) * 19;
export const beadDigit = (c: Column) => c.upper * 5 + c.lower;
export const beadCount = (cols: Column[]) => cols.reduce((total, c) => total + c.upper + c.lower, 0);
export const abacusValue = (cols: Column[]) => rodValue(cols.map(beadDigit));

// 计数题提到“上珠/下珠”时也会在试做里借用算盘。随书清单和舞台须认出同一批引用。
export function usesAbacus({ tool, crop, prompt }: ExplorePart) {
  return tool.kind === 'abacus' || tool.kind === 'place' && tool.mode === 'count' && !crop &&
    prompt.includes('算盘') && /[上下]珠/.test(prompt);
}

export function abacusAt(amount: number) {
  return rodsAt(amount, 5).map(n => ({ upper: Math.floor(n / 5), lower: n % 5 }));
}
export function abacusFacts(t: AbacusTool) {
  const rods = abacusAt(t.amount);
  const moves: BeadMove[] = [];
  for (let i = String(t.amount).length - 1; i >= 0; i--) {
    const { upper, lower } = rods[i];
    if (t.mode === 'read' || !(upper || lower)) moves.push({ place: i, count: beadDigit(rods[i]) });
    else {
      if (upper) moves.push({ place: i, half: 'upper', count: upper });
      if (lower) moves.push({ place: i, half: 'lower', count: lower });
    }
  }
  return { rods, moves, demo: t.amount + '　' + readNumber(t.amount) };
}

export function shiftBeads(cols: Column[], place: number, half: Half, index: number, toward?: boolean) {
  const col = cols[place];
  if (!col || !Number.isInteger(index) || index < 1 || index > (half === 'upper' ? 2 : 5)) return cols;
  const next = toward ?? index > col[half];
  const count = next ? Math.max(index, col[half]) : Math.min(index - 1, col[half]);
  if (count === col[half]) return cols;
  const after = cols.slice();
  after[place] = { ...col, [half]: count };
  return abacusValue(after) <= 10000 ? after : cols;
}
