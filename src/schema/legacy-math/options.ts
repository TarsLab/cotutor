/** 选择、拨数和组式可回填原页。舞台回显与交卷共用这些读法，无需载入其他教具和演示步骤。 */
import { sheetRecord } from '../book-sheet-record.ts';
import type { MathBlank } from '../book-lesson-part.ts';
export type { MathBlank, MathPart, MathTool } from '../book-lesson-part.ts';
import { longDigits } from './calculator.ts';
import { integerMark } from './integer-rings.ts';
import { placeMark } from './place-value.ts';
import { termMark } from './quantity.ts';
import { formulaKeysMark } from './make-formula.ts';
import { letterMark } from './letters.ts';
import { decimalKeysMark } from './decimal-keys.ts';
import { trialMarksMark } from './sample-log.ts';

import { mathChoice } from '../book-lesson-fields.ts';
export { mathRows, localMathBlank, mathSelections, mathChoice, toggleChoice } from '../book-lesson-fields.ts';

/** 循环小数展开时，孩子只填数字。省略号由答卷提供，回到原页、读给老师和示范时都要保留。 */
export function mathPrintedText(blank: MathBlank, value: string) {
  if (blank.kind === 'record' && blank.append) return value + blank.append;
  return blank.kind === 'decimalKeys' && blank.mode === '原样' && blank.suffix === '…' ? value + '…' : value;
}
export function pageMark(blank: MathBlank, strokes: [number, number][][]) {
  if (blank.kind === 'record') return sheetRecord(blank, strokes)?.text;
  if (blank.kind === 'longDigits') return longDigits(strokes);
  if (blank.kind === 'integers') return integerMark(blank, strokes);
  if (blank.kind === 'placeKeys') return placeMark(blank, strokes);
  if (blank.kind === 'terms') return termMark(blank.family,strokes);
  if (blank.kind === 'formulaKeys') return formulaKeysMark(blank,strokes);
  if (blank.kind==='letterKeys') return letterMark(blank,strokes);
  if (blank.kind==='decimalKeys') return decimalKeysMark(blank.mode,strokes);
  if (blank.kind === 'trialMarks') return trialMarksMark(blank,strokes);
  if (blank.kind === 'choice') return mathChoice(strokes, blank.choices, blank.many);
}
