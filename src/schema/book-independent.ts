/**
 * 独立答卷沿用 sheet@1 的公开输入和帧。讲解起点可能与作答组多对多，因此 answer 的
 * start 是从零起的卷面行号。整张表共用一幅画面时只授权第 0 行，仍按原组序交卷。
 * cells 只给家庭和舞台定位，隔离程序只拿行内下标。教师稿 grading@1 按合写后的
 * 行序、格序列出 keys，整题只绑定一个 judge，start 为 0。批改依据不进公开参数。
 * jointGroups 只声明哪些组要合看笔迹，即使共用一行答卷也按原题的作答组编号。
 */
import { z } from 'zod';
import { IndependentHintsSchema } from './book-paper-hints.ts';
import { mathLine } from './book-lesson-field-source.ts';
import { localMathBlank } from './book-lesson-ink.ts';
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

// submit 的格下标按合写后的行序展开，组下标按原组。none 不附图，unmarked 只附整图，
// full 必须逐格定位，optional 也允许不带图的单组交卷。locate 仅在混排时列出要转写的格。
// extra 声明附加原笔或口述，pairs 列出必须同时交齐的组。格宽只按公开书写要求编排。
const indices = z.array(z.int().min(0).lt(maxCells)).min(1).max(maxCells)
  .refine(a => a.every((n, i) => !i || a[i - 1] < n));
const submission = z.strictObject({
  image: z.enum(['none', 'unmarked', 'full', 'optional']),
  widths: z.array(z.enum(['square', 'wide', 'long'])).max(maxCells),
  roles: z.array(z.enum(['digits', 'unit', 'equation', 'question', 'finger', 'character', 'fact', 'product', 'division'])).min(1).max(maxCells),
  locate: indices.optional(), pairs: indices.optional(), extra: z.enum(['work', 'question', 'spoken']).optional(),
});

export const IndependentPaperSchema = z.strictObject({
  v: z.literal(1), whole: z.literal(true).optional(), rows: z.array(independentRow).min(1).max(maxCells),
  submit: submission, jointGroups: z.array(z.boolean()).min(1).max(maxCells).optional(),
}).refine(({ whole, rows }) => (whole ? rows.length === 1 : rows.every(r => r.cells.length <= FIELD_LIMIT)) &&
  rows.filter(r => r.work).length <= 1 && rows.filter(r => r.oral?.cell === 'question').length <= 1 &&
  JSON.stringify(rows).length <= 262144, '独立答卷的分行或规模有误');

export type IndependentRow = z.infer<typeof independentRow>;
export type IndependentPaper = z.infer<typeof IndependentPaperSchema>;

export const IndependentGradingSchema = z.strictObject({
  v: z.literal(1), id: sheetJudge.shape.id.regex(/^judge-[a-z0-9]/),
  sha256: sheetJudge.shape.sha256, bytes: sheetJudge.shape.bytes,
  hints: IndependentHintsSchema, keys: z.array(mathLine(160)).min(1).max(maxCells),
});
export type IndependentGrading = z.infer<typeof IndependentGradingSchema>;

export function independentGradingProblem(paper?: IndependentPaper, grading?: IndependentGrading) {
  if (!paper) return grading ? '判据缺少独立答卷' : undefined;
  if (!grading) return '独立答卷缺少随书判据';
  if (grading.keys.length !== paper.rows.reduce((n, row) => n + row.cells.length, 0))
    return '判据的参考答案与独立答卷格数不符';
  const names = paper.rows.flatMap(row => row.cells);
  if (grading.hints?.cells?.length !== names.length || grading.hints.cells.some((h, i) =>
    h.cell !== names[i] || h.extras !== undefined && h.extras >= names.length))
    return '教师定位与本题答格次序不符';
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
  const { roles, widths, extra, pairs, locate, image } = paper.submit;
  const blanks = paper.rows.flatMap(r => r.blanks);
  const count = blanks.length;
  const marked = image === 'full' || image === 'optional';
  // 手指操作与手写答数同图呈现。其余操作只读本地原笔，不能拿来替代待识图的手写格。
  const positions = blanks.flatMap((blank, i) => !localMathBlank(blank) || roles[i] === 'finger' ? [i] : []);
  const partial = positions.length > 0 && positions.length < count;
  if (marked !== !!positions.length || partial !== !!locate ||
      locate && (locate.length !== positions.length || locate.some((n, i) => positions[i] !== n)))
    throw Error(zone + '：识图位置与手写格、操作格不符');
  if (roles.length !== count || blanks.some((b, i) =>
    roles[i] === 'finger' && b.kind !== 'record' || roles[i] === 'question' && b.kind !== 'text') ||
    widths.length !== (marked && extra !== 'work' && extra !== 'question' ? groups.length : 0))
    throw Error(zone + '：交卷用途或格宽与原题不符');
  let slot = 0;
  const required = groups.flatMap((group, i) => {
    const questions = roles.slice(slot, slot + group.length).filter(role => role === 'question');
    slot += group.length;
    if (group.length < 2 || !questions.length) return [];
    if (group.length !== 2 || questions.length !== 1 || !paper.jointGroups?.[i])
      throw Error(zone + '：自拟问题和答数应合看笔迹');
    return [i];
  });
  if ((pairs?.length ?? 0) !== required.length || pairs?.some((n, i) => required[i] !== n))
    throw Error(zone + '：合交组与自拟问题不符');
  if (paper.rows.some(r => r.work) !== (extra === 'work') ||
      paper.rows.some(r => r.oral?.cell === 'question') !== (extra === 'question') ||
      paper.rows.some(r => r.oral?.send) !== (extra === 'spoken') ||
      (extra && !marked) ||
      (extra === 'spoken' && count !== 1) ||
      ((extra === 'work' || extra === 'question') && (groups.length !== 1 || !paper.jointGroups?.[0])))
    throw Error(zone + '：交卷列式或口述要求不符');
  let offset = 0;
  for (const row of paper.rows) {
    if (row.cells.some((_, i) => (roles[offset + i] === 'question') !== (row.oral?.cell === i && !row.oral.send)))
      throw Error(zone + '：口述位置与原格不符');
    offset += row.cells.length;
  }
}
