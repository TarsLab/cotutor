/** 通用答格只按落笔方式和已有题面能力选取。选择、数字、字母和小数均使用原有笔迹编码。 */
import { fractionPair } from '../../../schema/legacy-math/answer-layouts.ts';
import type { MathPart } from '../../../schema/book-lesson-part.ts';

export function ordinaryFields(part: MathPart) {
  return !part.calculator && part.blanks.every(b =>
    ['digits', 'expression', 'text', 'fraction', 'choice', 'decimalKeys', 'letterKeys'].includes(b.kind));
}

export function hasFractionPair({ tool, blanks }: MathPart) {
  return tool.kind === 'fraction' && blanks.some((_, i) => fractionPair(tool.asks, i));
}

// 只决定是否需要查阅旧题面。单视图的过渡版可能另带验算器或分数排版。
export function needsLegacy(part: MathPart) {
  if (part.sheet || !part.blanks.length) return false;
  if (!part.answer) return part.tool.kind !== 'instrument' || !ordinaryFields(part);
  const [view, extra] = part.answer.views;
  if (extra || view.kind === 'calculator') return false;
  return !!part.calculator || view.kind === 'shapes' && hasFractionPair(part);
}
