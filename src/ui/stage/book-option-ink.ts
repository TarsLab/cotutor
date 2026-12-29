/** 课本回显只接收公开选项和通用点列。更早的操作记录在需要时单独解码。 */
import { mathChoice, type MathBlank } from '../../schema/book-lesson-fields.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';

export function pageMark(blank: MathBlank, strokes: [number, number][][]) {
  if (blank.kind === 'choice') return mathChoice(strokes, blank.choices, blank.many);
  if (blank.kind === 'record') return sheetRecord(blank, strokes)?.text;
}
export function mathPrintedText(blank: MathBlank, value: string) {
  return blank.kind === 'record' && blank.append ? value + blank.append : value;
}
