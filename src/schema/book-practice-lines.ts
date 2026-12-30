/**
 * 综合练习的算式和口诀连线。印刷页按千分比定线头。
 * 入口顺序指向题稿的算式，fields 负责找对应的原笔。算式、得数和连线不能各用一套编号。
 */
import type { PracticeMaterial } from './book-practice-source.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact } from './book-lesson-story.ts';

type Match = PracticeMaterial['matchFacts'];
type Entries = { fields: number[][] };

export const matchGroup = (p: Entries, entry: number) => p.fields[entry][0] / 2;

// 一步表内乘除，或先乘再加减。示范、手势和核对需要相同的中间数和口诀。
export function parsePracticeFact(expression: string) {
  const parts = /^([1-9]\d?[×÷][1-9])([+-][1-9]\d?)?$/.exec(expression);
  const firstStep = parts && parseArithmetic(parts[1]);
  if (!firstStep || (parts[2] && firstStep.op !== '×')) return;
  const { a, b, op, result: first } = firstStep;
  const division = op === '÷', delta = Number(parts[2] ?? 0), value = first + delta;
  if (value < 0 || value > 99) return;
  return { a, b, first, division, extra: Math.abs(delta), sign: delta < 0 ? '-' : '+',
    fact: multiplicationFact(division ? first : a, b), value };
}

export const factModels = ['rows', 'countRows', 'each', 'parts', 'chain'] as const;
type FactModel = typeof factModels[number];

// 同一道除法可以平均分成几份，也可以每份放几个。明确给出画法时，换序保留本式的分法。
export function validFactModel(expression: string, model?: FactModel) {
  const f = parsePracticeFact(expression);
  if (!f) return false;
  if (f.extra) return !model || model === 'chain';
  if (f.b < 2 || (f.division ? f.first : f.a) < 2) return false;
  return !model || (f.division ? model === 'parts' || model === 'each' : model === 'rows' || model === 'countRows');
}

export function factModel({ expressions, models }: PracticeMaterial['factsLife'], i: number): FactModel {
  if (models) return models[i];
  // 沿用未分项指定画法的题稿。第一道纯乘法先数一行，第一道除法先分再数。
  const s = expressions[i];
  if (/[+-]/.test(s)) return 'chain';
  const divide = s.includes('÷');
  const first = expressions.findIndex(e => !/[+-]/.test(e) && e.includes('÷') === divide) === i;
  return divide ? first ? 'parts' : 'each' : first ? 'countRows' : 'rows';
}

export function matchPosition({ links: { columns } }: Match, index: number) {
  const left = index < columns[0].length;
  const row = left ? index : index - columns[0].length;
  const column = columns[left ? 0 : 1];
  return { left, row, count: column.length, y: column[row] };
}

// 同一句有多个端点时，在字的两侧略微错开。只使用题稿的印刷坐标。
export function printedMatch(m: Match, i: number, target: number) {
  const { left, row, count, y } = matchPosition(m, i);
  const { x, y: ends } = m.links;
  const gap = Math.min(ends[target] - (ends[target - 1] ?? 0), (ends[target + 1] ?? 1000) - ends[target]);
  const step = Math.min(2.5, gap / count / 2);
  return { x1: left ? x[0] : x[3], y1: y, x2: left ? x[1] : x[2], y2: ends[target] + (row - (count - 1) / 2) * step };
}
