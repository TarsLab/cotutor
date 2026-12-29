/**
 * 操作题由制稿、家庭和舞台共同按整问原格选控件。顺序是卷面保存顺序，不能从
 * 画面上按钮的位置猜格号。这里只列格型，题面参数、可行解和原笔仍交给各布局核对。
 */
const patterns = {
  cage: [['legPairs']],
  sumGrid: [['sumGroups']],
  makeFormula: [['formulaKeys']],
  splitProduct: [['factorCut', 'digits', 'digits', 'digits']],
  rideRoutes: [['choice', 'choice', 'decimalKeys']],
  meanPile: [['pourMoves', 'digits']],
  patternBench: [['patternTiles']],
  hundredWindow: [['windowNumbers'], ['letterKeys', 'letterKeys'], ['letterKeys', 'letterKeys', 'letterKeys', 'letterKeys']],
  quantity: [['terms', 'digits'], ['terms', 'expression', 'digits']],
  basket: [['baskets']],
  productCards: [['cardMaximum']],
  digitGame: [['deal']],
  courier: [['commands']],
} as const;

export type ActionLayout = keyof typeof patterns;
export const actionLayouts = Object.keys(patterns) as ActionLayout[];
export const actionEntries = [...new Set(Object.values(patterns).flat(2))];
export const ACTION_LIMIT = 4;

// 核对时按位置逐项匹配，不能把含分隔符的一条记录当成多种写法或多个路线选项。
export function sameActionValues(actual: readonly string[], expected: readonly string[]) {
  return actual.length === expected.length && actual.every((s, i) => s === expected[i]);
}

type Kind = { kind: string };
type Tool = Kind & { mode?: unknown };

// 先按题面识别待迁移的旧问。缺格或错序仍需要操作控件，不能误记为普通手写。
export function actionTool(tool: Tool): ActionLayout | undefined {
  if (tool.kind === 'meanPile' && tool.mode !== '分一分') return;
  return actionLayouts.find(k => k === tool.kind);
}

export function actionLayout(tool: Tool, blanks: readonly Kind[]): ActionLayout | undefined {
  if (!blanks.length || blanks.length > ACTION_LIMIT) return;
  const layout = actionTool(tool);
  if (layout && patterns[layout].some(row =>
    row.length === blanks.length && row.every((entry, i) => entry === blanks[i].kind))) return layout;
}
