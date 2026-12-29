/** 通用答格只按落笔方式和已有题面能力选取。选择、数字、字母和小数均使用原有笔迹编码。 */
import type { MathPart } from '../../schema/book-math-part.ts';

export function ordinaryFields(part: MathPart) {
  return !part.calculator && part.blanks.every(b =>
    ['digits', 'expression', 'text', 'fraction', 'choice', 'decimalKeys', 'letterKeys'].includes(b.kind));
}

export function fractionPair(part: MathPart, i: number) {
  const asks = part.tool.kind === 'fraction' ? part.tool.asks : undefined;
  return (asks?.[i] === 'top' || asks?.[i] === 'resultTop') && asks[i+1] === 'bottom' ||
    asks?.[i] === 'other' && asks[i+1] === 'divisor';
}

export function hasFractionPair(part: MathPart) {
  return part.tool.kind === 'fraction' && part.blanks.some((_, i) => fractionPair(part, i));
}

// 没有旧工具的题直接走通用答卷。保留旧工具的小问仍须确认原来的试做和联动布局。
export function paperMode(parts: readonly MathPart[]) {
  let legacy = false;
  for (const p of parts) {
    if (!p.blanks.length) continue;
    if (p.answer && !p.calculator) {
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
