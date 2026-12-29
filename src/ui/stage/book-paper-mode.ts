/** 通用答格只按落笔方式和已有题面能力选取。选择、数字、字母和小数均使用原有笔迹编码。 */
import { fractionPair } from '../../schema/book-math-answer-layouts.ts';
import type { MathPart } from '../../schema/book-math-part.ts';

export function ordinaryFields(part: MathPart) {
  return !part.calculator && part.blanks.every(b =>
    ['digits', 'expression', 'text', 'fraction', 'choice', 'decimalKeys', 'letterKeys'].includes(b.kind));
}

export function hasFractionPair({ tool, blanks }: MathPart) {
  return tool.kind === 'fraction' && blanks.some((_, i) => fractionPair(tool.asks, i));
}

// 没有旧工具的题直接走通用答卷。保留旧工具的小问仍须确认原来的试做和联动布局。
export function paperMode(parts: readonly MathPart[]) {
  let legacy = false;
  for (const p of parts) {
    if (!p.blanks.length) continue;
    if (p.answer) {
      if (p.answer.views[1] || p.answer.views[0].kind === 'calculator') continue;
      if (p.calculator) return 'custom';
      if (p.answer.views[0].kind === 'shapes' && hasFractionPair(p)) return 'custom';
      continue;
    }
    if (!ordinaryFields(p)) return 'custom';
    if (p.tool.kind !== 'instrument') {
      if (!p.instrument) return 'custom';
      legacy = true;
    }
  }
  return legacy ? 'legacy' : 'basic';
}
