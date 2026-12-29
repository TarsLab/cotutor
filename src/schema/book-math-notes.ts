/**
 * 舞台按小问加载记录板，制稿与安装只绑定正式答格。实测、试配、辅助线等保留在原草稿中，
 * 不给它们分配答格，也不从草稿推断孩子要交的数。
 */
export const noteLayouts = ['pace', 'tunnel', 'areaStrip', 'paperArea', 'localWeek', 'lunchTray', 'lunchPoll',
  'twoKinds', 'batchScale'] as const;
export type NoteLayout = typeof noteLayouts[number];
export const noteEntries = ['digits', 'decimalKeys', 'choice', 'text', 'lunchCodes'] as const;
export const NOTE_LIMIT = 4;

type Field = { kind: string; many?: unknown };
type Tool = { kind: string; mode?: unknown; task?: unknown; material?: unknown };

export function noteTool(tool: Tool, blanks: readonly Field[]): NoteLayout | undefined {
  if (blanks.length) return noteLayouts.find(k => k === tool.kind);
}

export function noteLayout(tool: Tool, blanks: readonly Field[]): NoteLayout | undefined {
  const kind = noteTool(tool, blanks);
  if (!kind || blanks.some(b => b.many)) return;
  const all = (n: number, entry: string) => blanks.length === n && blanks.every(b => b.kind === entry);
  switch (kind) {
    case 'pace':
      // 是否需要先求一人或两人的速度，由整题按路程和时间验算。
      if (blanks.length <= 3 && blanks.at(-1)?.kind === 'choice' &&
          blanks.slice(0, -1).every(b => b.kind === 'digits')) return kind;
      return;
    case 'tunnel': return all(2, 'choice') ? kind : undefined;
    case 'areaStrip': return all(3, 'digits') ? kind : undefined;
    case 'paperArea': return all(tool.task === '格点六边形' ? 1 : 3, 'decimalKeys') ? kind : undefined;
    case 'localWeek': return all(1, 'digits') ? kind : undefined;
    case 'lunchTray': return (tool.mode === '选菜' ? all(3, 'digits') : all(1, 'lunchCodes')) ? kind : undefined;
    case 'lunchPoll':
      if (blanks.length === 2 && blanks[0].kind === 'digits' && blanks[1].kind === 'choice') return kind;
      return;
    case 'twoKinds': return all(4, 'digits') ? kind : undefined;
    case 'batchScale': return all(tool.material === '纸' ? 2 : 1, 'text') ? kind : undefined;
  }
}
