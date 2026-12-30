/**
 * 独立答卷沿用 sheet@1 的公开输入和帧。讲解起点可能与作答组多对多，因此 answer 的
 * start 是从零起的卷面行号。整张表共用一幅画面时只授权第 0 行，仍按原组序交卷。
 * cells 只给家庭和舞台定位，隔离程序只拿行内下标。教师稿 grading@1 按合写后的
 * 行序、格序列出 keys，整题只绑定一个 judge，start 为 0。批改依据不进公开参数。
 * jointGroups 只声明哪些组要合看笔迹，即使共用一行答卷也按原题的作答组编号。
 */
import { z } from 'zod';
import { mathLine } from './book-lesson-field-source.ts';
import { sheetJudge, sheetPart, FIELD_LIMIT } from './book-sheet.ts';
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
  v: z.literal(1), whole: z.literal(true).optional(), rows: z.array(independentRow).min(1).max(maxCells),
  jointGroups: z.array(z.boolean()).min(1).max(maxCells).optional(),
}).refine(({ whole, rows }) => (whole ? rows.length === 1 : rows.every(r => r.cells.length <= FIELD_LIMIT)) &&
  rows.filter(r => r.work).length <= 1 && rows.filter(r => r.oral?.cell === 'question').length <= 1 &&
  JSON.stringify(rows).length <= 262144, '独立答卷的分行或规模有误');

export type IndependentRow = z.infer<typeof independentRow>;
export type IndependentPaper = z.infer<typeof IndependentPaperSchema>;

export const IndependentGradingSchema = z.strictObject({
  v: z.literal(1), id: sheetJudge.shape.id.regex(/^judge-[a-z0-9]/),
  sha256: sheetJudge.shape.sha256, bytes: sheetJudge.shape.bytes,
  keys: z.array(mathLine(160)).min(1).max(maxCells),
});
export type IndependentGrading = z.infer<typeof IndependentGradingSchema>;

export function independentGradingProblem(paper?: IndependentPaper, grading?: IndependentGrading) {
  if (!paper) return grading ? '判据缺少独立答卷' : undefined;
  if (!grading) return '独立答卷缺少随书判据';
  if (grading.keys.length !== paper.rows.reduce((n, row) => n + row.cells.length, 0))
    return '判据的参考答案与独立答卷格数不符';
}

/** 先用原题规则合并共用一个书写位置的格，再逐个比对，不能靠数量相同替换或重排答案。 */
export function checkIndependentPaper(zone: string, paper: IndependentPaper | undefined, groups: string[][]) {
  if (!groups.length && !paper) return;
  if (paper?.jointGroups && paper.jointGroups.length !== groups.length)
    throw Error(zone + '：合看笔迹的组数与原题不符');
  const rows = paper?.whole ? [groups.flat()] : groups;
  if (!paper || paper.rows.length !== rows.length ||
      rows.some((ids, i) => ids.length !== paper.rows[i].cells.length || ids.some((id, j) => id !== paper.rows[i].cells[j])))
    throw Error(zone + '：缺少独立答卷或随书格序与原题不符');
}
