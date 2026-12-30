/** 逐问数学题的公开格序。编排可以附上独立的跟学图面，按本问摘要核对后交给随书脚本解释。 */
import type { SheetPart } from './book-sheet.ts';

export type MathPart = SheetPart;
export type MathBlank = SheetPart['blanks'][number];
export type MathPicture =
  | { kind: 'mathLesson'; tool: MathPart['tool']; instrument?: undefined; graph?: undefined; piece?: undefined }
  | { kind: 'mathLesson'; instrument: MathPart['tool']['ref']; tool: unknown; graph?: unknown; piece?: unknown };

export function mathMapping(parts: MathPart[], printed: string[]) {
  let slot = 0;
  const fields = parts.map(part => part.blanks.map(() => slot++));
  return { fields, groups: fields.filter(row => row.length).map(row => row.length), printed: printed.length };
}
