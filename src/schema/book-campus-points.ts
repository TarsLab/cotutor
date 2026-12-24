/**
 * 校园教具的图上坐标。跟学、方向牌和校园略图共用顺时针编号。
 * 校园图始终上北；人的正面可以换，纸牌的字也可以换位置。
 */
import type { Point } from './book-lesson-story.ts';

export const campusAt = (index: number): Point => [146 + index % 3 * 254, 52 + Math.floor(index / 3) * 118];
export const center: Point = [400, 170];
export function crossAt(side: number, r = 118, [x, y] = center): Point {
  return [x + [0, r, 0, -r][side], y + [-r, 0, r, 0][side]];
}
export const cardAt = (side: number, count = 1, index = 0) =>
  crossAt(side, count === 1 ? 105 : count === 2 ? 92 : 65, [400 + (index - (count - 1) / 2) * (770 / count), 170]);
