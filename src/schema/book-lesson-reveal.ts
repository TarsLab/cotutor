/** 跟学时一问逐格揭晓，只有末步才给出全部示范。旧稿没有揭晓表时沿用原编排。 */
import type { MathPart } from './book-lesson-part.ts';
import { previousReveal } from './legacy-math/reveal.ts';

export function mathRevealed(part: MathPart, cells: string[], step: number, last: number) {
  if (step === last) return cells;
  if (!part.sheet) return previousReveal(part, cells, step, last);
  return part.sheet.reveal?.[step]?.map(i => cells[i]) ?? [];
}
