/**
 * 小导游的方位换算。地图格子从左到右逐排编号，方向从北起顺时针编号。
 * 跟学、独立作答和家庭服务共用这套坐标。移动地名不改变孩子已经点过的格子。
 */
import type { CampusSite } from './book-campus-source.ts';

export const directions = ['北', '东', '南', '西'];
export const siteAt = (sites: CampusSite[], name: string) => sites.findIndex(site => site.name === name);

// 仅认上下左右相邻格，不能把上一排末格和下一排首格当作相邻。
export function bearing(sites: CampusSite[], from: string, to: string) {
  const a = siteAt(sites, from), b = siteAt(sites, to);
  if (a < 0 || b < 0 || Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) !== 1) return -1;
  return [-3, 1, 3, -1].indexOf(b - a);
}
