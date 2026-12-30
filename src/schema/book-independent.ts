/**
 * 独立答卷沿用 sheet@1 的公开输入和帧。讲解起点可能与作答组多对多，因此 answer 的
 * start 是从零起的卷面行号。整张表共用一幅画面时只授权第 0 行，仍按原组序交卷。
 * cells 只给家庭和舞台定位，隔离程序只拿行内下标。批改依据不进公开参数。
 */
import { z } from 'zod';
import { mathLine } from './book-lesson-field-source.ts';
import { sheetPart, FIELD_LIMIT } from './book-sheet.ts';
import { teachingToolId } from './book-teaching-tool.ts';
import { isBookCellName } from './regions.ts';

const row = sheetPart.shape;
const maxCells = 160;
const independentRow = z.strictObject({
  prompt: row.prompt, lines: row.lines, crop: row.crop, caption: mathLine(100).optional(),
  cells: z.array(z.string().refine(isBookCellName)).min(1).max(maxCells),
  blanks: z.array(row.blanks.element).min(1).max(maxCells),
  sheet: row.sheet.pick({ v: true, params: true, draft: true, side: true, listen: true, note: true,
    joint: true, digit: true }).extend({ id: teachingToolId }),
  oral: z.strictObject({
    cell: z.union([z.literal('question'), z.int().min(0).lt(maxCells)]),
    hint: mathLine(160), send: z.literal(true).optional(),
  }).optional(),
  work: z.literal(true).optional(),
}).refine(({ cells, blanks, sheet, caption, crop, oral, work }) =>
  cells.length === blanks.length && new Set(cells).size === cells.length &&
  (!caption || !!crop) && (!work || !!sheet.draft) && (!crop || !sheet.draft || !!work) &&
  (!oral || oral.cell === 'question' || !!blanks[oral.cell]) &&
  (!sheet.joint || cells.length > 1) && !sheet.digit?.some(i => blanks[i]?.kind !== 'digits'),
'答卷格、题图或口述入口与本行不符');

export const IndependentPaperSchema = z.strictObject({
  v: z.literal(1), whole: z.literal(true).optional(), rows: z.array(independentRow).min(1).max(160),
}).refine(({ whole, rows }) => (whole ? rows.length === 1 : rows.every(r => r.cells.length <= FIELD_LIMIT)) &&
  rows.filter(r => r.work).length <= 1 && rows.filter(r => r.oral?.cell === 'question').length <= 1 &&
  JSON.stringify(rows).length <= 262144, '独立答卷的分行或规模有误');

export type IndependentRow = z.infer<typeof independentRow>;
export type IndependentPaper = z.infer<typeof IndependentPaperSchema>;

/** 先用原题规则合并共用一个书写位置的格，再逐个比对，不能靠数量相同替换或重排答案。 */
export function checkIndependentPaper(zone: string, paper: IndependentPaper | undefined, groups: string[][]) {
  if (!groups.length && !paper) return;
  const rows = paper?.whole ? [groups.flat()] : groups;
  if (!paper || paper.rows.length !== rows.length ||
      rows.some((ids, i) => ids.length !== paper.rows[i].cells.length || ids.some((id, j) => id !== paper.rows[i].cells[j])))
    throw Error(zone + '：缺少独立答卷或随书格序与原题不符');
}
