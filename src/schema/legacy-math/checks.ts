/** 旧稿中的槽名、可接受写法和教师运算，只在这一问使用旧协议时解释。 */
import { edgeKey, readMatch } from './network.ts';
import { linkProblem } from './network-source.ts';
import { onRayScale, rayBase, rayInk, rayMark } from './protractor.ts';
import { mathText } from './order.ts';
import { letterAllowed } from './letters.ts';
import { decimalKeyValue } from './decimal-keys.ts';
import type { MathBlank, MathPart } from '../book-lesson-part.ts';
import type { AnswerCheck } from '../book-answer.ts';

type Material = { parts: MathPart[]; groups: string[][]; printed: string[]; keys?: string[][]; answerChecks?: (AnswerCheck | null)[];
};

/** 只在家庭服务把受限运算编成现有的逐格核对表。混排时旧格依次消费 keys，本问无声明则 checks 对应位置为 null。 */
export function legacyKeys({ parts, keys, answerChecks }: Material): string[][] | undefined {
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

export function normalize(blank: MathBlank, value: string) {
  return blank.kind === 'letterKeys' ? value : mathText(value);
}

export function answersProblem(b: MathBlank, values: string[], printed: boolean, coupled: boolean) {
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

export function independentView(answer: NonNullable<MathPart['answer']>) {
  return answer.views[0].kind === 'ray' || answer.views[0].kind === 'links';
}
