/** 教具与手势共用的尺寸和落点。随书编排已有完整动作，显示图形时不再载入生成动作的规则。 */
import type { Point } from './book-lesson-story.ts';

// 教具坐标系为 800 × 340。动作的起点和终点也供舞台摆放图形，用同一条线算手势进度。
export const lotusX = (i: number) => 88 + 156 * i;
export const columnX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 74;
export const columnY = (i: number, each: number) => 148 + (i - (each - 1) / 2) * 30;
export const weekY = (i: number) => 90 + 51 * i;
export function petalPoint(position: number, radius: number, count: number): Point {
  const angle = (position - .5) * 2 * Math.PI / count;
  return [400 + radius * Math.sin(angle), 164 - radius * Math.cos(angle)];
}
export const berryX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 120;
export const objectX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 112;
export const sourcePitch = (total: number) => Math.min(68, 700 / total);
export const sourceX = (i: number, total: number) => 400 + (i - (total - 1) / 2) * sourcePitch(total);
export const trayPitch = (each: number, groups: number) => Math.min(62, (720 / groups - 14) / each - 5);
export const trayX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * (720 / groups);

export function arrayLayout(rows: number, cols: number) {
  // 只有两列时，滑动只跨一个间距，尽量用足高度让起点和箭尖分开。
  const pitch = Math.min(54, 346 / cols, (cols === 2 ? 280 : 266) / rows);
  const x = (col: number) => 211 + (col - (cols - 1) / 2) * pitch;
  const y = (row: number) => 151 + (row - (rows - 1) / 2) * pitch;
  return { x, y, pitch };
}
export const arraySlot = (row: number, rows = 3): Point => [690, rows === 1 ? 201 : 167 + (row - (rows - 1) / 2) * 85];
export const gateX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * Math.min(63, 352 / (groups - 1));
export const triangle: [Point, Point, Point] = [[221, 72], [95, 249], [347, 249]];
