/**
 * 作图控件由题面的几何结构确定。制稿、安装与舞台共用这份布局名，外部程序只负责讲解。
 * 观察积木也能出连线题，这时原笔是点对，不能按涂方格的控件解释。
 */
import type { MathTool } from '../book-lesson-part.ts';

export const drawingLayouts = [
  'linePair', 'setSquare', 'shapeHunt', 'paperSlice', 'tileAssembly', 'treasurePlan', 'paperAngle', 'cubeViews',
  'triangleHeight', 'polygonFan', 'symmetryAxes', 'gridMotion', 'shiftBoard', 'latticeArea', 'tileStudio', 'bladeTurn',
] as const;
export type DrawingLayout = typeof drawingLayouts[number];

export function drawingLayout(tool: MathTool) {
  if (tool.kind === 'cubeViews' && tool.mode === '连线') return;
  return drawingLayouts.find(kind => kind === tool.kind);
}
