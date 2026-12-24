/**
 * 小导游的方位换算。地图格子从左到右逐排编号，方向从北起顺时针编号。
 * 跟学、独立作答和家庭服务共用这套坐标。移动地名不改变孩子已经点过的格子。
 */
import type { CampusMaterial, CampusSite } from './book-campus-source.ts';

export const directions = ['北', '东', '南', '西'];
export const sides = ['上', '右', '下', '左'];
export const hands = ['左', '右'];
export const quarter = (n: number) => (n % 4 + 4) % 4;
export const directionAt = (top: number, side: number) => directions[quarter(top + side)];
export const sideOf = (top: number, direction: number) => quarter(direction - top);
export const bodyOrder = [0, 2, 3, 1];
export const bodyLabels = ['前面', '后面', '左面', '右面'];
export const campusPosition = (i: number) => ['上', '中', '下'][Math.floor(i / 3)] + '排' + ['左', '中', '右'][i % 3] + '格';
export const siteAt = (sites: CampusSite[], name: string) => sites.findIndex(site => site.name === name);

// 仅认上下左右相邻格，不能把上一排末格和下一排首格当作相邻。
export function bearing(sites: CampusSite[], from: string, to: string) {
  const a = siteAt(sites, from), b = siteAt(sites, to);
  if (a < 0 || b < 0 || Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) !== 1) return -1;
  return [-3, 1, 3, -1].indexOf(b - a);
}

export function facingTurns(m: CampusMaterial['facing']) {
  const aim = bearing(m.sites, m.at, m.aim);
  return m.toward.map(name => {
    const face = bearing(m.sites, m.at, name);
    const hand = sideOf(face, aim) === 3 ? 0 : 1;
    return { face, hand, turn: aim + (hand ? -1 : 1) };
  });
}

export function fillCard({ fill }: CampusMaterial['rotate']) {
  const known = sides.indexOf(fill.side), top = quarter(directions.indexOf(fill.direction) - known);
  const order = [2, 3, 1].map(d => quarter(known + d));
  return { known, top, order };
}

export const sunDirection = (m: CampusMaterial['sunrise']) => m.event === '日出' ? 1 : 3;
export const needleDirection = (m: CampusMaterial['sunrise']) => m.needle === '红' ? 0 : 2;
export const recordPairs = (m: CampusMaterial['record']) => m.pairStarts.map(first => {
  const n = directions.indexOf(first);
  return [n, quarter(n + 2)];
});

// 一楼图中的门名、标北记号和箭头都只描述这一幅图。
export function floorLabels(m: CampusMaterial['floor']) {
  return [m.upper.includes(m.room) ? '上边' : '下边', '右上角的' + m.marker + '三角', m.arrow + '边',
    m.sideExit, m.outside, m.lowerExit];
}
