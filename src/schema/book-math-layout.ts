/**
 * 统计、运算律、结构图和列举表用原格填入特定位置。相同题面也有普通问、观察问和
 * 小数预览问，找版式时先分用途。实际行列数、已有数字和各格的值由原题验算器核对。
 */
export const fieldLayouts = ['frequency', 'statTable', 'operationLaw', 'topicTree', 'cageTable'] as const;
export type FieldLayout = typeof fieldLayouts[number];
export const layoutEntries = ['digits', 'expression', 'choice'] as const;
export const LAYOUT_LIMIT = 9;

type Field = { kind: string; many?: unknown };
type Tool = {
  kind: string; ask?: unknown; from?: unknown; numbers?: unknown; decimal?: unknown;
  law?: unknown; items?: unknown; branches?: unknown;
};
export function layoutTool(tool: Tool, blanks: readonly Field[]): FieldLayout | undefined {
  if (!blanks.length) return;
  switch (tool.kind) {
    case 'frequency': if (tool.ask === '分组' || tool.ask === '合计') return tool.kind; break;
    case 'statTable': if (tool.from !== undefined) return tool.kind; break;
    case 'operationLaw': if (!tool.numbers && !tool.decimal) return tool.kind; break;
    case 'topicTree': case 'cageTable': return tool.kind;
  }
}
export function fieldLayout(tool: Tool, blanks: readonly Field[]): FieldLayout | undefined {
  const kind = layoutTool(tool, blanks);
  const n = blanks.length;
  if (!kind || n < 2 || n > LAYOUT_LIMIT) return;
  if (kind === 'topicTree') {
    if (Array.isArray(tool.branches) && n >= tool.branches.length &&
        blanks.every(b => b.kind === 'choice' && !b.many)) return kind;
    return;
  }
  if (kind === 'statTable') {
    if (Array.isArray(tool.items) && n === tool.items.length &&
        blanks.every(b => b.kind === 'digits' || b.kind === 'expression')) return kind;
    return;
  }
  if (!blanks.every(b => b.kind === 'digits')) return;
  if (kind === 'operationLaw') {
    const count = tool.law === '加法交换律' || tool.law === '乘法交换律' ? 4 : 6;
    return n === count ? kind : undefined;
  }
  if (kind === 'frequency' ? n <= 4 : n >= 4) return kind;
}

// 分组试做只整理原始记录。统计格单独填写，不能由脚本代写。
export function layoutTrial(tool: Tool, blanks: readonly Field[]) {
  return fieldLayout(tool, blanks) === 'frequency';
}
