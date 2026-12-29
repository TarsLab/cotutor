/**
 * 制稿、安装与舞台共用图上标数、画高和涂色的格序。读盘和选平行边没有涂色格，
 * 画高和估面积的后续读数仍与图上操作同问，不能把图单独交卷。
 */
export const colorLayouts = ['decimalTrack', 'decimalPaint', 'areaRuler', 'areaPaint', 'chancePaint'] as const;
export type ColorLayout = typeof colorLayouts[number];
export const colorEntries = ['scalePoints', 'decimalFill', 'rulerFoot', 'paintedArea', 'chanceFill', 'decimalKeys', 'choice'] as const;
export const COLOR_LIMIT = 5;

type Field = { kind: string; many?: unknown };
type Tool = {
  kind: string; mode?: unknown; compare?: unknown; name?: unknown; identify?: unknown; drawOnly?: unknown; ask?: unknown;
};

export function colorTool(tool: Tool, blanks: readonly Field[]): ColorLayout | undefined {
  if (blanks.length) return colorLayouts.find(k => k === tool.kind);
}

export function colorLayout(tool: Tool, blanks: readonly Field[]): ColorLayout | undefined {
  const kind = colorTool(tool, blanks);
  if (!kind) return;
  const n = blanks.length, first = blanks[0].kind;
  if (kind === 'areaRuler' && tool.identify) {
    if (n === 3 && blanks.every((b, i) => b.kind === 'choice' && !!b.many === (i === 0))) return kind;
    return;
  }
  if (blanks.some(b => b.many)) return;
  switch (kind) {
    case 'decimalTrack':
      if (first === 'scalePoints' && (tool.compare ? n === 2 && blanks[1].kind === 'choice' : n === 1)) return kind;
      return;
    case 'decimalPaint': return n === 1 && first === 'decimalFill' ? kind : undefined;
    case 'chancePaint':
      if (tool.mode !== '读盘') return n === 1 && first === 'chanceFill' ? kind : undefined;
      if (n === (tool.ask === '最大最小' ? 2 : 1) && blanks.every(b => b.kind === 'choice')) return kind;
      return;
    case 'areaPaint':
    case 'areaRuler': {
      const paint = kind === 'areaPaint';
      const count = paint ? 4 : tool.drawOnly ? 1 : tool.name === '梯形' ? 5 : 4;
      if (n === count && first === (paint ? 'paintedArea' : 'rulerFoot') &&
          blanks.slice(1).every(b => b.kind === 'decimalKeys')) return kind;
    }
  }
}
