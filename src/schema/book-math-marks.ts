/**
 * 制稿、安装和舞台按本问辨认标记控件。配对后的两格及本轮与累计之间的三格仍用原输入，
 * 不能只绑定卡片而把相邻的数留给另一套核对规则。
 */
export const markLayouts = ['regroup', 'decimalProduct', 'runningScores'] as const;
export type MarkLayout = typeof markLayouts[number];
export const markEntries = ['choice', 'digits', 'expression', 'decimalKeys', 'rankCards'] as const;
export const MARK_LIMIT = 5;

type Field = { kind: string; many?: unknown };
type Tool = { kind: string; mode?: unknown; scores?: unknown };

export function markTool(tool: Tool, blanks: readonly Field[]): MarkLayout | undefined {
  if (tool.kind === 'runningScores' && blanks.some(b => b.kind === 'rankCards')) return tool.kind;
  if ((tool.kind === 'regroup' || tool.kind === 'decimalProduct' && tool.mode === '点位') &&
      blanks.some(b => b.kind === 'choice')) return tool.kind;
}

export function markLayout(tool: Tool, blanks: readonly Field[]): MarkLayout | undefined {
  const kind = markTool(tool, blanks);
  const [first, second, third] = blanks;
  if (!kind || first.many) return;
  if (kind === 'decimalProduct') return blanks.length === 1 ? kind : undefined;
  if (kind === 'regroup') {
    if (blanks.length === 3 && first.kind === 'choice' && second.kind === third.kind &&
        ['digits', 'expression', 'decimalKeys'].includes(second.kind)) return kind;
    return;
  }
  const scores = tool.scores;
  if (!Array.isArray(scores) || !Array.isArray(scores[0]) || first.kind !== 'rankCards') return;
  if (scores[0].length === 1) return blanks.length === 1 ? kind : undefined;
  if (blanks.length === 5 && blanks[4].kind === 'rankCards' &&
      blanks.slice(1, 4).every(b => b.kind === 'decimalKeys')) return kind;
}
