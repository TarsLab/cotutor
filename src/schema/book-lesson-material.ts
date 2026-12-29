/**
 * 逐问讲解和答卷的共用装订检查。验证格序、公开题面、权限和示范，教师依据不进入公开计划。
 * 老稿允许与新版同卷，只有旧行的核对依据需要解释原来的槽位和课程规则。
 */
import { z } from 'zod';
import { sheetPart, sheetJudge, type SheetJudge } from './book-sheet.ts';
import { sheetPrintedText } from './book-lesson-fields.ts';
import { choiceProblem, mathLine } from './book-lesson-field-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { mathMapping, type MathPart } from './book-lesson-part.ts';
import { AnswerCheckSchema, type AnswerCheck } from './book-answer.ts';
import { legacyKeys, normalize, answersProblem, independentView } from './legacy-math/checks.ts';
import { mathPrintedText } from './legacy-math/options.ts';
import { instrumentPart } from './legacy-math/instrument-source.ts';
import { legacyPart, legacyProblem } from './legacy-math/lesson-source.ts';
import { legacyBlankProblem } from './legacy-math/blank-source.ts';
export { mathGroupLimit } from './legacy-math/lesson-source.ts';

export const mathPart: z.ZodType<MathPart> = z.union([sheetPart, legacyPart, instrumentPart]);
export const mathMaterial = {
  parts: z.array(mathPart).min(1).max(64), printed: z.array(mathLine(41)).max(256),
  judges: z.array(sheetJudge.nullable()).min(1).max(64).optional(),
  answerChecks: z.array(AnswerCheckSchema.nullable()).min(1).max(64).optional(),
  keys: z.array(z.array(mathLine(68)).min(1).max(32)).max(256).optional(),
};

type Material = { parts: MathPart[]; groups: string[][]; printed: string[]; keys?: string[][]; answerChecks?: (AnswerCheck | null)[];
  judges?: (SheetJudge | null)[] };

export function mathLessonKeys(material: Material) {
  if (material.parts.every(p => p.sheet)) return material.answerChecks ? undefined : material.keys;
  return legacyKeys(material);
}

export function mathLessonProblem(a: Material, script: BookExplanation) {
  const cells = a.groups.flat(), { printed } = a, keys = mathLessonKeys(a);
  if (!keys || keys.length !== cells.length) return '每个独立答格都要有核对依据';
  if (new Set(printed).size !== printed.length || printed.some(id => !cells.includes(id))) return '原格重复或未分配';
  const starts = script.methods[0].steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  const { fields } = mathMapping(a.parts, printed);
  const checked = a.parts.some(p => p.sheet?.id);
  if (checked ? a.judges?.length !== a.parts.length : a.judges !== undefined) return '随书判据与小问数不符';
  if (starts.length !== fields.length || !script.follow) return '逐问讲稿与教具不符';
  for (const [i, part] of a.parts.entries()) {
    const entry = script.follow.entries[i], demo = entry?.kind === 'lesson' && entry.frames.at(-1)?.demo;
    if (part.sheet?.reads) {
      const rows = a.parts.filter(p => p.blanks.length);
      const j = rows.indexOf(part);
      if (part.sheet.reads.some(r => !r.zone && (r.row >= j || !rows[r.row].sheet?.share?.length))) return '跨行引用须由前面小问共享';
    }
    if (!!part.sheet?.id !== !!a.judges?.[i]) return '随书判据与本问入口不符';
    if (part.sheet?.reveal && (entry.kind !== 'lesson' || part.sheet.reveal.length !== entry.frames.length - 1))
      return '揭晓的格序与讲解步数不符';
    const steps = script.methods[0].steps.slice(starts[i], starts[i + 1]);
    if (!demo || demo.length !== part.lines || !steps[0].hintSteps || steps[0].partSteps !== steps.length)
      return '提示、示范或小问停点与题稿不符';
    const writes = steps.flatMap(step => step.write ?? []);
    const columns = fields[i].map(index => keys[index]);
    const printedText = part.sheet ? sheetPrintedText : mathPrintedText;
    if (part.coupled) {
      const size = columns[0]?.length;
      if (columns.length < 2 || !size || size < 2 || columns.some(v => v?.length !== size)) return '配套答案的格数或组数不符';
      const solutions = columns[0].map((_, k) => JSON.stringify(columns.map((list, j) => normalize(part.blanks[j], list[k]))));
      if (new Set(solutions).size !== size) return '配套解法重复';
    }
    for (const [j, b] of part.blanks.entries()) {
      const values = columns[j], id = cells[fields[i][j]];
      if (!values?.length || !id) return '答格与核对依据不符';
      const onPage = printed.includes(id);
      if (!part.sheet && onPage && part.answer && independentView(part.answer)) return '射线与配对须在独立答卷上完成';
      if (part.tool.kind !== 'instrument') {
        const issue = legacyBlankProblem(part, b, values, onPage);
        if (issue) return issue;
      }
      if (b.kind === 'record' && onPage && (!b.codec || b.codec.type === 'pairs' || b.codec.type === 'point')) return '原格缺少文字回显';
      if (b.kind === 'choice') {
        const issue = choiceProblem(b, values, onPage);
        if (issue) return issue;
        if (part.sheet && !part.sheet.joint && new Set(values).size !== values.length) return '同一格写法重复';
      }
      if (!part.sheet) {
        const issue = answersProblem(b, values, !!part.coupled);
        if (issue) return issue;
      }
      if (b.kind === 'choice' && b.unmarked && values[0] === b.unmarked) {
        if (writes.some(w => w.at === id)) return '留空选项不用示范笔迹';
      } else if (onPage && !writes.some(w => w.at === id && w.text === printedText(b, values[0]))) return '原格示范与核对依据不符';
    }
    if (writes.some(w => {
      const j = fields[i].indexOf(cells.indexOf(w.at));
      return !printed.includes(w.at) || j < 0 || printedText(part.blanks[j], columns[j][0]) !== w.text;
    })) return '示范须对应本问原格';
    if (part.tool.kind !== 'instrument') {
      const issue = legacyProblem(a.parts, i, demo, columns, entry.frames[0].speech);
      if (issue) return issue;
    }
  }
}

export function publicMathLesson<T extends Material>(a: T, script: BookExplanation) {
  if (mathLessonProblem(a, script)) return;
  // 保留题面原有的序列化次序，避免升级时改变既有凭据的摘要。新教师字段默认不下发。
  const fields = new Set(['layout', 'groups', 'fields', 'anchor', 'pencil', 'extra', 'whole', 'heading',
    'badge', 'sequence', 'parts', 'printed', 'notes']);
  return Object.fromEntries(Object.entries(a).filter(([name]) => fields.has(name))) as Omit<T, 'keys' | 'answerChecks' | 'judges'>;
}
