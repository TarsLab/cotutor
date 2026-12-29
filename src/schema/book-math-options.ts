/** 选择、拨数和组式可回填原页。舞台回显与交卷共用这些读法，无需载入其他教具和演示步骤。 */
import { sheetRecord } from './book-sheet-record.ts';
import type { MathBlank, MathPart } from './book-math-part.ts';
export type { MathBlank, MathPart, MathTool } from './book-math-part.ts';
import { longDigits } from './book-math-calculator.ts';
import { integerMark } from './book-math-integer-rings.ts';
import { placeMark } from './book-math-place-value.ts';
import { termMark } from './book-math-quantity.ts';
import { formulaKeysMark } from './book-math-make-formula.ts';
import { letterMark } from './book-math-letters.ts';
import { decimalKeysMark } from './book-math-decimal-keys.ts';
import { trialMarksMark } from './book-math-sample-log.ts';

/** 选项只保存从一开始的序号，手写笔迹必须走识图，不能被误当作点选。 */
type Option = Extract<MathBlank, { kind:'choice' }>;
export function mathSelections(ink: [number, number][][], choices: string[], many = false) {
  if (ink.length > (many ? choices.length : 1)) return [];
  const selected = new Set<number>();
  for (const stroke of ink) {
    if (stroke.length !== 1) return [];
    const [i, y] = stroke[0];
    if (!Number.isInteger(i) || y !== 0 || i < 1 || i > choices.length || selected.has(i)) return [];
    selected.add(i);
  }
  return choices.filter((_, index) => selected.has(index + 1));
}
export function mathChoice(ink: [number, number][][], choices: string[], many = false) {
  return mathSelections(ink, choices, many).join('、') || undefined;
}
// 按题面顺序保存多选，先点哪个都可以。再点同一项只撤回这一项。
export function toggleChoice(blank: Option, ink: [number, number][][], index: number): [number, number][][] {
  const selected = mathSelections(ink, blank.choices, blank.many);
  return blank.choices.flatMap((label, i) =>
    (i === index ? !selected.includes(label) : blank.many && selected.includes(label)) ? [[[i + 1, 0] as [number, number]]] : []);
}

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

export function mathRows(parts: MathPart[]) {
  return parts.filter(part => part.blanks.length);
}
/** 只有这四种笔迹要转写，其余格按各自的操作记录在本机读取。 */
export const localMathBlank = (blank: MathBlank) =>
  blank.kind !== 'digits' && blank.kind !== 'expression' && blank.kind !== 'text' && blank.kind !== 'fraction';
