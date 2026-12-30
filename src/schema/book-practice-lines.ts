/**
 * 综合练习的算式和口诀连线。印刷页按千分比定线头。
 * 入口顺序指向题稿的算式，fields 负责找对应的原笔。算式、得数和连线不能各用一套编号。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact } from './book-lesson-story.ts';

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
export type FactModel = typeof factModels[number];

// 同一道除法可以平均分成几份，也可以每份放几个。明确给出画法时，换序保留本式的分法。
export function validFactModel(expression: string, model?: FactModel) {
  const f = parsePracticeFact(expression);
  if (!f) return false;
  if (f.extra) return !model || model === 'chain';
  if (f.b < 2 || (f.division ? f.first : f.a) < 2) return false;
  return !model || (f.division ? model === 'parts' || model === 'each' : model === 'rows' || model === 'countRows');
}
