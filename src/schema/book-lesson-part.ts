/** 数学小问的公开题面和格序。制包、安装与旧版编排共用，核对新画面无需推演旧动作。 */
import type { SheetRecord, SheetPart } from './book-sheet.ts';
import type { z } from 'zod';
import type { instrumentPart } from './legacy-math/instrument-source.ts';
import type { legacyPart, LegacyTool } from './legacy-math/lesson-source.ts';
import type { Links } from './legacy-math/network.ts';

export type InstrumentPart = z.infer<typeof instrumentPart>;
type LegacyPart = z.infer<typeof legacyPart>;
// 原有消费者要遍历混排的一组格，沿用统一的访问形状。源稿先按各自契约单独解析。
export type MathTool = LegacyTool | InstrumentPart['tool'];
export type MathBlank = LegacyPart['blanks'][number] | SheetRecord;
export type MathPart = Omit<LegacyPart, 'tool' | 'blanks'> & { tool: MathTool; blanks: MathBlank[]; sheet?: SheetPart['sheet'] };
export type MathPicture = { kind: 'mathLesson'; tool: MathTool; graph?: Links; piece?: Extract<MathBlank, { kind:'shade' }>['shape'];
  instrument?: MathPart['instrument'] };
export function mathMapping(parts: MathPart[], printed: string[]) {
  let slot = 0;
  const fields = parts.map(part => part.blanks.map(() => slot++));
  return { fields, groups: fields.filter(row => row.length).map(row => row.length), printed: printed.length };
}

/** 听数题的公开答卷只有表宽。进入跟学后，才从这一问的首句还原示范。 */
export function mathPicture({ tool, blanks, instrument }: MathPart, speech?: string): MathPicture {
  if (tool.kind === 'instrument') return { kind: 'mathLesson', tool };
  const marks = blanks.find(b => b.kind === 'shade');
  const graph = tool.kind === 'network' && blanks[0]?.kind === 'links' ? blanks[0] : undefined;
  const shown = tool.kind === 'placeValue' && tool.listen && speech !== undefined
    ? { kind: 'placeValue' as const, mode: '写数' as const, reading: speech.replace(/。$/, '') } : tool;
  return { kind: 'mathLesson', tool: shown, ...(marks && { piece: marks.shape }), ...(graph && { graph }),
    ...(instrument && { instrument }) };
}
