/**
 * 数学整题在制包和安装时共用的核对。两种小问可混排，共用原格、联判与示范规则。
 * 纯随书教具由制稿端保证题意。保留专用题面的旧稿还要逐问按原规则验算。
 */
import { z } from 'zod';
import { sheetPart, sheetJudge, type SheetJudge } from './book-sheet.ts';
import type { BookExplanation } from './book-explanation.ts';
import { AnswerCheckSchema, type AnswerCheck } from './book-answer.ts';
import { edgeKey, readMatch } from './book-math-network.ts';
import { linkProblem } from './book-math-network-source.ts';
import { onRayScale, rayBase, rayInk, rayMark } from './book-math-protractor.ts';
import { mathMapping, type MathPart, type MathBlank } from './book-math-part.ts';
import { mathText } from './book-math-order.ts';
import { mathPrintedText } from './book-math-options.ts';
import { letterAllowed } from './book-math-letters.ts';
import { decimalKeyValue } from './book-math-decimal-keys.ts';
import { instrumentPart, mathLine } from './book-math-instrument-source.ts';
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

/** 只在家庭服务把受限运算编成现有的逐格核对表。混排时旧格依次消费 keys，本问无声明则 checks 对应位置为 null。 */
export function mathLessonKeys({ parts, keys, answerChecks }: Material): string[][] | undefined {
  if (!parts.some(p => p.answer)) return answerChecks ? undefined : keys;
  if (answerChecks?.length !== parts.length) return;
  const columns: string[][] = [];
  let old = 0;
  for (const [i, part] of parts.entries()) {
    const check = answerChecks[i];
    if (!part.answer) {
      if (check !== null) return;
      for (const _ of part.blanks) {
        const column = keys?.[old++];
        if (!column) return;
        columns.push(column);
      }
      continue;
    }
    const { slots, views: [view] } = part.answer;
    const slot = slots[0], rule = check?.rules[0], blank = part.blanks[0];
    if (!rule || rule.bind[0] !== slot.name) return;
    if ('entry' in slot) {
      if (!('values' in rule)) return;
      if (rule.bind.length !== part.blanks.length || rule.values.length !== rule.bind.length ||
          rule.bind.some((name, j) => name !== view.bind[j] || name !== slots[j]?.name)) return;
      if (rule.op === 'networkValues' || rule.op === 'pairValues' || rule.op === 'calculatorValues' || rule.op === 'numberValues') {
        const kind = { networkValues: 'network', pairValues: 'pairs', calculatorValues: 'calculator', numberValues: 'numbers' }[rule.op];
        const codec = kind === 'network' ? 'links@2' : kind + '@1';
        if (part.coupled || slot.codec !== codec || !('layout' in view) || view.kind !== kind || view.layout !== part.tool.kind) return;
        // 只在图上允许多条路线。点号、可达性、等值小数和路径全集都由原图核对。
        if (rule.op === 'networkValues' && (blank.kind !== 'links' || linkProblem(blank, rule.values[0]) ||
            blank.rule === 'match' && rule.values[0].length !== 1 || rule.values.slice(1).some(v => v.length !== 1))) return;
        columns.push(...rule.values);
      } else if (rule.op === 'noteValues' || rule.op === 'colorValues' || rule.op === 'measureValues') {
        const kind = { noteValues: 'notes', colorValues: 'color', measureValues: 'measure' }[rule.op];
        if (!('layout' in view) || view.kind !== kind || view.layout !== part.tool.kind ||
            slot.codec !== kind + '@1' || part.coupled) return;
        // 只有实测换算、长宽面积的单位写法和移取误差允许多值。各列独立，具体值由原题逐项验算。
        const tool = part.tool;
        if (tool.kind !== 'batchScale' && rule.values.some((v, j) => v.length !== 1 &&
            !(tool.kind === 'perimeter' && (tool.mode === '移取' ||
              tool.mode === '量面积' && part.blanks[j].kind === 'text')))) return;
        columns.push(...rule.values);
      } else if (rule.op === 'markValues' || rule.op === 'layoutValues') {
        const kind = rule.op === 'markValues' ? 'mark' : 'layout';
        if (!('layout' in view) || view.kind !== kind || view.layout !== part.tool.kind || slot.codec !== kind + '@1') return;
        // 配对首步可以任选，但小计和总数必须出自同一次选择。总数相同也要逐组保留。
        const paired = part.tool.kind === 'regroup';
        if (!!part.coupled !== paired || paired && blank.kind !== 'choice') return;
        const count = paired && blank.kind === 'choice' ? blank.choices.length : 1;
        if (rule.values.some(v => v.length !== count)) return;
        columns.push(...rule.values);
      } else if (rule.op === 'selectValues') {
        if (slot.codec !== 'select@1' || view.kind !== 'select' || view.layout !== part.tool.kind) return;
        // 自选若干组线段的多解只在一个格里。转盘才允许方向和角度各有两项，并按相同下标核对。
        const alternatives = part.tool.kind === 'edgeSort' && part.tool.want !== undefined;
        if (rule.values.some((v, j) => !(alternatives && j === 0) && v.length !== (part.coupled ? 2 : 1))) return;
        columns.push(...rule.values);
      } else if (rule.op === 'actionValues') {
        if (slot.codec !== 'actions@1' || view.kind !== 'actions' || view.layout !== part.tool.kind) return;
        // 数量关系卡、横式和得数独立取值。路线的两段和总长必须来自同一次选择。
        if (part.tool.kind === 'quantity') {
          if (part.coupled || rule.values.some((v, j) =>
            v.length > (part.blanks[j].kind === 'terms' ? 2 : part.blanks[j].kind === 'expression' ? 4 : 1))) return;
        } else {
          const paired = part.tool.kind === 'rideRoutes' && !part.tool.shortest;
          if (!!part.coupled !== paired || rule.values.some(v => v.length !== (paired ? 6 : 1))) return;
        }
        columns.push(...rule.values);
      } else if (rule.op === 'shapeValues') {
        if (slot.codec !== 'shapes@1' || view.kind !== 'shapes' || view.layout !== part.tool.kind || part.coupled) return;
        // 例如线段两种端点顺序均可，其后的选择格仍只有一个值。不能套用作图的同解列。
        columns.push(...rule.values);
      } else if (rule.op === 'drawingValues' || rule.op === 'tableValues' || rule.op === 'previewValues') {
        const kind = { drawingValues: 'drawing', tableValues: 'table', previewValues: 'preview' }[rule.op];
        if (!('layout' in view) || view.layout !== part.tool.kind || view.kind !== kind || slot.codec !== kind + '@1') return;
        // 配套问保留同一解法在每列中的位置。整题校验还要从公开题面重新枚举所有可行解。
        if (rule.values.some(v => part.coupled ? v.length < 2 || v.length !== rule.values[0].length : v.length !== 1)) return;
        columns.push(...rule.values);
      } else {
        if (rule.op === 'placeValue' ? slot.codec !== 'place@1' || view.kind !== 'place'
          : slot.codec !== 'columns@1' || view.kind !== 'columns' || view.layout !== part.tool.kind) return;
        columns.push(...rule.values.map(value => [value]));
      }
      continue;
    }
    if (slot.codec === 'links@1') {
      if (rule.op !== 'edgeSet' || view.kind !== 'links' || blank.kind !== 'links') return;
      // 教师表按原笔点号填写。用相同的解码器拦住自连、同组、重边、抢占和越界。
      const pairs = readMatch(slot, rule.edges.map(([a, b]) => [[a, 4], [b, 4]]));
      if (pairs?.length !== slot.split) return;
      const key = edgeKey(pairs);
      if (linkProblem(blank, [key])) return;
      columns.push([key]);
      continue;
    }
    if (rule.op !== 'rayDirection' || view.kind !== 'ray' || blank.kind !== 'ray' ||
        rule.direction === slot.start || !onRayScale(rayBase(slot.start, view.clockwise), rule.direction)) return;
    const value = rayMark(blank, rayInk(rule.direction, true));
    if (!value) return;
    columns.push([value]);
  }
  if (old ? keys?.length !== old : keys !== undefined) return;
  return columns;
}

function normalize(blank: MathBlank, value: string) {
  return blank.kind === 'letterKeys' ? value : mathText(value);
}

function answersProblem(b: MathBlank, values: string[], printed: boolean, coupled: boolean) {
  if (b.kind === 'fraction' && values.some(v => !/^(?:[01]|\d+\/[1-9]\d*)$/.test(v))) return '分数格的核对依据不符';
  if (b.kind === 'choice') {
    if (printed !== !!b.onPage) return '选项与原格不符';
    if (b.unmarked && (!b.onPage || b.many || !b.choices.includes(b.unmarked))) return '留空选项只用于原格单选';
    if (b.many && b.choices.some(v => v.includes('、'))) return '多选项内不能再用顿号';
    for (const value of values) {
      const selected = b.many ? value.split('、') : [value];
      if (b.choices.filter(v => selected.includes(v)).join('、') !== value) return '选项或作答依据不符，请按题面顺序填写';
    }
  }
  if (!coupled && new Set(values.map(v => normalize(b, v))).size !== values.length) return '同一格写法重复';
  if (b.kind === 'letterKeys' && values.some(v => !letterAllowed(b, v))) return '请核对字母键盘的符号、式子或简写要求';
  if (b.kind === 'decimalKeys' && values.some(v => !decimalKeyValue(b.mode, v))) return '小数键盘的依据应为数值或读法';
  if (b.kind === 'digits' && values.some(v => !/^\d+$/.test(v))) return '数字格的依据不是整数';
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
      const view = part.answer?.views[0].kind;
      if (onPage && (view === 'ray' || view === 'links')) return '射线与配对须在独立答卷上完成';
      if (part.tool.kind !== 'instrument') {
        const issue = legacyBlankProblem(part, b, values, onPage);
        if (issue) return issue;
      }
      if (b.kind === 'record' && onPage && (!b.codec || b.codec.type === 'pairs' || b.codec.type === 'point')) return '原格缺少文字回显';
      const issue = !part.sheet || b.kind === 'choice' ? answersProblem(b, values, onPage, !!part.coupled || !!part.sheet?.joint) : undefined;
      if (issue) return issue;
      if (b.kind === 'choice' && b.unmarked && values[0] === b.unmarked) {
        if (writes.some(w => w.at === id)) return '留空选项不用示范笔迹';
      } else if (onPage && !writes.some(w => w.at === id && w.text === mathPrintedText(b, values[0]))) return '原格示范与核对依据不符';
    }
    if (writes.some(w => {
      const j = fields[i].indexOf(cells.indexOf(w.at));
      return !printed.includes(w.at) || j < 0 || mathPrintedText(part.blanks[j], columns[j][0]) !== w.text;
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
