/**
 * 从印着的数字和空位复原乘法竖式，供制稿和跟学使用。
 * 第二个部分积最后一列空出来，不能把省写的零当作孩子能填的数字。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { puzzleSlots } from './book-math-division-puzzle.ts';
import { tap } from './book-lesson-story.ts';

export type ProductPuzzle = Extract<MathTool, {kind: 'productPuzzle'}>;
const fits = (line: string, value: string) => value.length === line.length &&
  [...line].every((s,i) => s === '□' ? value[i] !== '·' : value[i] === s);

export function solveProduct({rows}: ProductPuzzle) {
  const w = rows[0].length;
  if (rows.some(line => line.length !== w)) return;
  const padded = (n: number) => String(n).padStart(w, '·');
  const candidates = (limit: number, line: string) =>
    Array.from({length: limit-10}, (_,i) => i+10).filter(n => fits(line, padded(n)));
  const seconds = candidates(100, rows[1]).filter(n => n%10);
  let only: { grid: string[]; result: string } | undefined;
  for (const a of candidates(1000, rows[0])) for (const b of seconds) {
    const first = padded(a*(b%10));
    if (!fits(rows[2], first)) continue;
    const second = String(a*Math.floor(b/10)).padStart(w-1,'·')+'·';
    if (!fits(rows[3], second) || !fits(rows[4], padded(a*b))) continue;
    if (only) return;
    only = { grid: [padded(a), padded(b), first, second, padded(a*b)], result: a+'×'+b+'='+a*b };
  }
  return only;
}

export const puzzleX = (col: number) => 71 + col*65;
export const puzzleY = (row: number) => 39 + row*65;
export function productPuzzleDrawing(t: ProductPuzzle, plan: ReturnType<typeof layout>) {
  const slots = puzzleSlots(t);
  for (const group of t.order) {
    const s = slots[group[0]];
    if (s) plan.add('ready',tap(puzzleX(s.col),puzzleY(s.row)),undefined,'由已印数字推算第'+(s.row+1)+'行');
  }
}
