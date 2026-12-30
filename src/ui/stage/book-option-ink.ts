/** 课本回显只接收公开选项和通用点列，在有笔迹时按需加载。 */
import { mathChoice, type MathBlank } from '../../schema/book-lesson-fields.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';

export function pageMark(blank: MathBlank, strokes: [number, number][][]) {
  if (blank.kind === 'choice') return mathChoice(strokes, blank.choices, blank.many);
  if (blank.kind === 'record') return sheetRecord(blank, strokes)?.text;
}
export { sheetPrintedText } from '../../schema/book-lesson-fields.ts';
