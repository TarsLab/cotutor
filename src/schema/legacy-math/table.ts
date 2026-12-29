/**
 * 制稿、安装和舞台共用。表格以整问选布局，格型只决定输入方式。
 * 数字、选项也能组成表格，观察问不建槽。每种表的列数和语义还须在制包时按题面复算。
 */
const entries = {
  barChart: ['barHeights', 'choice', 'digits'],
  cashBook: ['decimalKeys'],
  numberWorkshop: ['choice', 'ownNumber'],
  zooMap: ['choice', 'zooTrip'],
  chanceTable: ['choice'],
  sampleLog: ['trialMarks', 'decimalKeys'],
  diceTrial: ['rollPaper', 'decimalKeys', 'choice', 'digits'],
  planting: ['treeRow', 'choice', 'digits', 'decimalKeys'],
} as const;

export type TableLayout = keyof typeof entries;
export const tableLayouts = Object.keys(entries) as TableLayout[];
export const tableEntries = [...new Set(Object.values(entries).flat())];
export const TABLE_LIMIT = 18;

type Kind = { kind: string };
export function tableLayout(tool: Kind, blanks: readonly Kind[]): TableLayout | undefined {
  if (!blanks.length || blanks.length > TABLE_LIMIT) return;
  const layout = tableLayouts.find(k => k === tool.kind);
  if (layout && blanks.every(b => entries[layout].some(e => e === b.kind))) return layout;
}

// 读图时可以另开随书试做。只读选择题的题面，正式选项仍由宿主填写和保存。
export function tableTrial(tool: Kind, blanks: readonly Kind[]) {
  return tool.kind === 'barChart' && blanks.length > 0 && blanks.every(b => b.kind === 'choice');
}
