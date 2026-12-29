/**
 * 一问可能逐格揭晓。随书画面按已核对的节拍读取末步，旧画面用兼容编排给出的末步。
 * 判定只看公开题面和格序，不让脚本决定孩子在哪一步看到了答案。
 */
import type { MathPart } from './book-math-part.ts';
import { sumRevealed } from './book-math-place-sum.ts';
import { puzzleRevealed } from './book-math-division-puzzle.ts';
import { divisionRevealed } from './book-math-division.ts';
import { longProductRevealed } from './book-math-long-product.ts';
import { placeValueRevealed } from './book-math-place-value.ts';
import { integerLineRevealed } from './book-math-integer-line.ts';
import { batchScaleRevealed } from './book-math-batch-scale.ts';
import { latticeRevealed } from './book-math-lattice.ts';
import { decimalPuzzleRevealed } from './book-math-decimal-puzzle.ts';
import { productRevealed } from './book-math-product.ts';

export function mathRevealed({ tool, blanks, form, sheet }: MathPart, cells: string[], step: number, last: number) {
  if (step === last) return cells;
  if (sheet) return sheet.reveal?.[step]?.map(i => cells[i]) ?? [];
  if (tool.kind === 'placeSum') return sumRevealed(tool, step, cells);
  if (tool.kind === 'divisionPuzzle' || tool.kind === 'productPuzzle') return puzzleRevealed(tool, step, cells);
  if (tool.kind === 'longDivision') return divisionRevealed(tool, step, cells);
  if (tool.kind === 'longProduct') return longProductRevealed(tool, step, cells);
  if (tool.kind === 'placeValue') return placeValueRevealed(tool, step, cells);
  if (tool.kind === 'integerLine') return integerLineRevealed(tool, step, cells);
  if (tool.kind === 'batchScale') return batchScaleRevealed(tool, step, cells);
  if (tool.kind === 'lattice') return latticeRevealed(tool, step, cells);
  if (tool.kind === 'decimalPuzzle') return decimalPuzzleRevealed(tool, step, cells);
  if (tool.kind === 'product') return productRevealed(tool, step, cells);
  if (tool.kind !== 'order') return [];
  if (form) {
    const shown = step - (last - form.length);
    const n = form.slice(0, Math.max(0, shown)).join('').split('□').length - 1;
    return cells.slice(0, n);
  }
  const select = Number(blanks[0]?.kind === 'choice');
  const shown = step - (last - (blanks.length - select));
  return cells.slice(0, select + Math.max(0, shown));
}
