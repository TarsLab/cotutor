/**
 * 没有 tool 字段的首批方格讲稿和课状态只记得工具名。读旧包和继续旧课共用这三幅原图。
 * 只含孩子可以看到的起始摆法，随课状态内联进孩子端。
 */
import type { BookGridMode } from './lesson.ts';
import type { BookGridTool } from './book-grid.ts';

export function legacyGrid(mode: BookGridMode): BookGridTool {
  switch (mode) {
    case 'rows': return { mode, rows: [[0, 8], [0, 8], [0, 8], [0, 8]] };
    case 'slide': return { mode, rows: [[1, 8], [0, 8], [0, 8], [1, 8]], moving: [1, 2] };
    case 'stair': return {
      mode, rows: [[4, 1], [3, 3], [2, 5], [1, 7], [0, 9]], cells: [1, 4, 5, 9, 10, 11, 16, 17, 18, 19],
      line: [[4, 1], [4, 5]], shape: 'square',
    };
  }
}
