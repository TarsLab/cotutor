/**
 * 连续三幅方格图的起始摆法。点排、平移、切拼三件教具共用行列数和边长，
 * 跟学与答卷按同一组尺寸取图。独立的自由拼图不受这组三图的排法限制。
 */
import type { BookGridTool } from './book-grid.ts';

export const gridModes = ['rows', 'slide', 'stair'] as const;
export type GridSeries = { rows: number; cols: number; side: number };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function seriesTool(mode: BookGridTool['mode'], { rows, cols, side }: GridSeries): BookGridTool {
  switch (mode) {
    case 'rows': return { mode, rows: range(rows).map(() => [0, cols]) };
    case 'slide': return {
      mode, rows: range(rows).map(i => [!i || i === rows - 1 ? 1 : 0, cols]),
      moving: range(rows - 2).map(i => i + 1),
    };
    case 'stair': return {
      mode, rows: range(side).map(y => [side - 1 - y, 2 * y + 1]),
      // 第 y 排（从零计）前面的奇数之和是 y²，左边切走 y 格。
      cells: range(side).flatMap(y => range(y).map(i => y * y + i)),
      line: [[side - 1, 1], [side - 1, side]], shape: 'square',
    };
  }
}

export function gridWidth(tool: BookGridTool) {
  return Math.max(...tool.rows.map(([x, n]) => x + n));
}
