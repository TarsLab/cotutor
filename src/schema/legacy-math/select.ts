/**
 * 选择题按整问确定图上选择、分线或排卡布局。先认题面以保留旧卷的能力，
 * 再核对原格，防止把需要手写的后续格或旋转方向漏出声明。这里不引入画板和教师依据。
 */
const patterns = {
  overlay: [['choice']],
  turnSeries: [['choice']],
  headingDial: [['choice']],
  campusMap: [['choice'], ['choice', 'choice'], ['choice', 'digits', 'digits']],
  triangleSort: [['choice']],
  metricRank: [['rankCards']],
  edgeSort: [['edgeGroups'], ['edgeGroups', 'digits']],
  spinDial: [['choice'], ['digits'], ['choice', 'choice'], ['choice', 'digits'], ['choice', 'choice', 'digits']],
} as const;

export type SelectLayout = keyof typeof patterns;
export const selectLayouts = Object.keys(patterns) as SelectLayout[];
export const selectEntries = [...new Set(Object.values(patterns).flat(2))];
export const SELECT_LIMIT = 3;

type Kind = { kind: string };
export function selectTool(tool: Kind, blanks: readonly Kind[]): SelectLayout | undefined {
  if ((tool.kind === 'campusMap' || tool.kind === 'headingDial') && blanks[0]?.kind !== 'choice') return;
  return selectLayouts.find(k => k === tool.kind);
}

export function selectLayout(tool: Kind, blanks: readonly Kind[]): SelectLayout | undefined {
  if (!blanks.length || blanks.length > SELECT_LIMIT) return;
  const layout = selectTool(tool, blanks);
  if (layout && patterns[layout].some(row =>
    row.length === blanks.length && row.every((entry, i) => entry === blanks[i].kind))) return layout;
}

// 角度相同的两种旋向也要各占一个解，不能按角度去重。
export function pairedTurn(task: { item: string; number?: number }) {
  return task.item === '风车' || task.item === '花瓣' && task.number !== 1;
}
