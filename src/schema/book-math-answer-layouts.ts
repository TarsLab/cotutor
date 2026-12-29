/**
 * 连线、分数线、计算器和分组记录的格序。制稿和家庭服务共用，舞台只取公开布局。
 * 分数线跨两格，验算器没有格。给已有填绘或竖式加一层排版时不再分配答格。
 */
type Field = { kind: string; rule?: unknown };
type Tool = { kind: string };
export const networkLayouts = ['network', 'pairSeries', 'tiles', 'tangram'] as const;
export const numberLayouts = ['code', 'transfer', 'integerRings', 'venn', 'rental', 'meeting'] as const;
export const calculatorLayouts = ['productPattern', 'tiles'] as const;
export const calculatorModes = ['计算', '验算', '小数乘法', '小数除法'] as const;

export function networkLayout(tool: Tool, blanks: readonly Field[]) {
  const [first, ...rest] = blanks;
  if (first?.kind !== 'links' || rest.some(b => b.kind !== 'digits')) return;
  if (tool.kind === 'network') return first.rule !== 'match' && rest.length <= 1 ? tool.kind : undefined;
  if (first.rule !== 'match') return;
  if (tool.kind === 'pairSeries' && rest.length === 3) return tool.kind;
  if ((tool.kind === 'tiles' || tool.kind === 'tangram') && !rest.length) return tool.kind;
}

export function numberLayout(tool: Tool, blanks: readonly Field[]) {
  const layout = numberLayouts.find(k => k === tool.kind);
  if (!layout || !blanks.length) return;
  const first = { code: 'serial', transfer: 'strides', integerRings: 'integers', venn: 'members',
    rental: 'fleet', meeting: 'trip' }[layout];
  if (first !== blanks[0].kind) return;
  if (blanks.length === 1 && layout !== 'meeting') return layout;
  if ((layout === 'meeting' || layout === 'rental') && blanks.length === 2 && blanks[1].kind === 'digits') return layout;
}

export function calculatorLayout(tool: Tool, blanks: readonly Field[], mode?: typeof calculatorModes[number]) {
  if (!blanks.length || blanks.length > 3) return;
  if (mode === '小数乘法' || mode === '小数除法')
    return tool.kind === 'tiles' && blanks.length === 1 && blanks[0].kind === 'decimalKeys' ? tool.kind : undefined;
  if (blanks.some(b => b.kind !== 'longDigits' && b.kind !== 'digits')) return;
  // 长数字键盘可独立打开，普通手写题必须实际带有计算器。
  if (!mode && !blanks.some(b => b.kind === 'longDigits')) return;
  if (tool.kind === 'tiles' || tool.kind === 'productPattern' && blanks.length === 1) return tool.kind;
}

export function fractionPair(asks: readonly unknown[] | undefined, i: number) {
  return (asks?.[i] === 'top' || asks?.[i] === 'resultTop') && asks[i + 1] === 'bottom' ||
    asks?.[i] === 'other' && asks[i + 1] === 'divisor';
}

export function fractionStacks(asks: readonly unknown[] | undefined, bind: readonly string[]) {
  if (!asks || asks.length !== bind.length) return [];
  return bind.flatMap((name, i) => fractionPair(asks, i) ? [[name, bind[i + 1]]] : []);
}
