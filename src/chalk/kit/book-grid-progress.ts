/**
 * 舞台和老师从孩子眼前的方格读出进度。只看各排和实占的格子，换一种拼法也能接着讲。
 * 排齐不代表孩子已经说清为什么能按排算，是否理解由老师听过回答再判断。
 */
import type { BookGridPose, BookMathTool } from '../../schema/index.ts';
import { cutTiles } from './book-cut.ts';

export function gridProgress(tool: BookMathTool, pose: BookGridPose) {
  if (tool.mode === 'rows' && 'rows' in pose)
    return { mode: tool.mode, count: pose.rows.length, total: tool.rows.length };
  if (tool.mode === 'slide' && 'shift' in pose) {
    // 教具保证所有固定排起点相同，活动排也一样，且每排等长。
    const fixed = tool.rows.find((_, i) => !tool.moving.includes(i))!;
    const offset = tool.rows[tool.moving[0]][0] + pose.shift - fixed[0];
    return { mode: tool.mode, aligned: offset === 0, offset };
  }
  if (tool.mode === 'stair' && 'turns' in pose) {
    const { fixed, moving, overlap } = cutTiles(pose, tool);
    const cells = [...fixed, ...moving];
    const span = (axis: 0 | 1) => {
      const values = cells.map(p => p[axis]);
      return Math.max(...values) - Math.min(...values) + 1;
    };
    const width = span(0), height = span(1);
    const rectangle = !overlap.length && width * height === cells.length;
    return { mode: tool.mode, square: rectangle && width === height, rectangle, overlap: overlap.length, width, height, cells };
  }
}
