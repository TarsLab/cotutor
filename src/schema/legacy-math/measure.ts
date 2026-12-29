/**
 * 制稿、安装与舞台共用读尺、移取和沿边测量的格序。量角器继续使用射线或独立试做。
 * 量边时每边有一格，末格记周长，最多八边。量面积允许手写带单位或只填数字。
 */
export const measureLayouts = ['ruler', 'perimeter'] as const;
export type MeasureLayout = typeof measureLayouts[number];
export const measureEntries = ['digits', 'text', 'segment', 'choice'] as const;
export const MEASURE_LIMIT = 9;

type Field = { kind: string; many?: unknown };
type Tool = { kind: string; asks?: unknown; mode?: unknown; points?: unknown };

export function measureTool(tool: Tool, blanks: readonly Field[]): MeasureLayout | undefined {
  if (blanks.length) return measureLayouts.find(k => k === tool.kind);
}

export function measureLayout(tool: Tool, blanks: readonly Field[]): MeasureLayout | undefined {
  const kind = measureTool(tool, blanks);
  if (!kind || blanks.some(b => b.many)) return;
  const n = blanks.length, first = blanks[0].kind;
  if (kind === 'ruler') {
    const asks = tool.asks;
    if (!Array.isArray(asks) || n !== asks.length || n > 5) return;
    if (asks.includes('segment')) return n === 1 && first === 'segment' ? kind : undefined;
    return blanks.every(b => b.kind === 'digits') ? kind : undefined;
  }
  switch (tool.mode) {
    case '移取': return n === 1 && first === 'segment' ? kind : undefined;
    case '比较': return n === 1 && first === 'choice' ? kind : undefined;
    case '量面积': return n === 3 && blanks.every(b => b.kind === 'digits' || b.kind === 'text') ? kind : undefined;
    case '周长': return n === 1 && first === 'digits' ? kind : undefined;
    case '量边':
      if (Array.isArray(tool.points) && n === tool.points.length + 1 && n >= 4 && n <= MEASURE_LIMIT &&
          blanks.every(b => b.kind === 'digits')) return kind;
  }
}
