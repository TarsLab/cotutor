/** 没有 tool 字段的首批方格讲稿只记得工具名，读旧包时用这三幅原图。 */
import type { BookGridTool } from './book-grid.ts';

export function legacyGrid(mode: BookGridTool['mode']): BookGridTool {
  switch (mode) {
    case 'rows': return { mode, rows: [[0, 8], [0, 8], [0, 8], [0, 8]] };
    case 'slide': return { mode, rows: [[1, 8], [0, 8], [0, 8], [1, 8]], moving: [1, 2] };
    case 'stair': return {
      mode, rows: [[4, 1], [3, 3], [2, 5], [1, 7], [0, 9]], cells: [1, 4, 5, 9, 10, 11, 16, 17, 18, 19],
      line: [[4, 1], [4, 5]], shape: 'square',
    };
  }
}
