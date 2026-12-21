/**
 * 人教二上印刷第 76 页原图练习。书页、舞台和交题共用分组与触点，批改答案只在家庭服务核对。
 * 纸上第 4 题按栏完成，第 1、5 题按行。作答顺序与制作时为格子编号的顺序不同。
 */
export const SQUARES_SOURCE = 'b7c84671803bec668a9f581185780f2295e7fca32f0ed5147854477d1aca0f98';
export const SQUARES_PAGE = 81;
export const SQUARES_ZONE = '76-1.3';
export const SQUARES_CELLS = ['76-格0', '76-格1', '76-格2'];
// 三幅图下共用的演算纸随题保存，不属于任何一空，也不参加批改。
export const SQUARES_WORK = '81.76-方格演算';
// 三图各有一层记号，提问时只取正在看的那一幅。
export const SQUARES_MARKS = SQUARES_CELLS.map((_, i) => '81.76-方格圈画' + i);
// 琴键答卷另存两块手写区。只有答句的两个数落回原书空格，圈画不参加批改。
export const PIANO_ZONE = '76-1.2';
export const PIANO_WORK = '81.76-琴键算式';
export const PIANO_MARKS = '81.76-琴键圈画';
// 演算纸以旧版 1000×360 的上沿中点为锚。宽屏两侧可扩展到负横坐标，竖屏向下扩展。
export const PAPER_INK_LIMIT = 10000;
export function paperPoint(x: number, y: number): boolean {
  return Math.abs(x) <= PAPER_INK_LIMIT && y >= 0 && y <= PAPER_INK_LIMIT;
}
export type PaperVerdict = 'correct' | 'unclear' | 'retry' | 'unit' | 'equation' | 'calculation' | 'answer' | 'unavailable';
export const PAGE_FACTS: [number, number][] = [
  [7, 2], [5, 7], [6, 7], [5, 8],
  [4, 7], [7, 7], [3, 8], [8, 8],
  [7, 3], [7, 6], [8, 5], [8, 4],
];
export const PAGE_STARTS: Record<string, number[]> = {
  '76-1.1': PAGE_FACTS.map((_, i) => i * 2),
  '76-1.2': [0],
  [SQUARES_ZONE]: [0, 2, 5],
  '76-1.4': [0, 2, 5],
  '76-1.5': [0, 3, 5, 7, 9, 12, 14, 16, 18, 20, 22],
};

export function pageGroups(zone: string): string[][] {
  switch (zone) {
    case '76-1.1': return [9, 13, 17].map(first => [0, 1, 2, 3].map(i => '76-格' + (first + i)));
    case '76-1.2': return [['76-白键', '76-黑键']];
    case SQUARES_ZONE: return [SQUARES_CELLS.slice()];
    case '76-1.4': return [['76-格5'], ['76-格4', '76-格6'], ['76-格3', '76-格7']];
    case '76-1.5': return [4, 7].map((n, r) => Array.from({ length: n }, (_, i) => '76-数列' + (r ? '下' : '上') + (i + 1)));
    default: return [];
  }
}

/** 点图一次带出一组或一个空。把讲稿入口和原书格绑定，手写时仍能找回同一问的备课。 */
export function pageParts(zone: string) {
  const groups = pageGroups(zone);
  if (!groups.length) return [];
  const parts = zone === '76-1.2' || zone === '76-1.4' ? groups : groups.flat().map(c => [c]);
  return parts.map((cells, i) => {
    const start = PAGE_STARTS[zone][i];
    return { zone, start, key: SQUARES_PAGE + '.' + zone + '/' + start, cells: cells.map(id => SQUARES_PAGE + '.' + id) };
  });
}
export type PagePart = ReturnType<typeof pageParts>[number];

// 孩子开口时冻结画面进度。只传动作和位置，数值结论由老师从对应的备课里取。
export const SQUARE_PHASES = ['swipe', 'slide', 'turn', 'move', 'ready', 'count', 'multiply', 'result', 'fill', 'write', 'submitted',
  'fact', 'keys', 'group', 'jump'] as const;
export type SquareProgress = { phase: typeof SQUARE_PHASES[number]; row?: number; lit?: number; spoken?: number; step?: number };
export const SQUARE_HELP = ['guided', 'shown'] as const;
export type SquareHelp = typeof SQUARE_HELP[number];
