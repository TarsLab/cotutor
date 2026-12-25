/**
 * 方向与点线图每一步怎么变，装包核对和示范动画用同一套操作。
 * 点路径存有序位置；摆地点存每个格的编号；点线记选中次序。转立方体只改视角，不改已点过的角。
 */
import type { RouteTool } from './book-route.ts';

// 未标尺寸的旧教具使用原来的网格。分割线从左至右，再从上至下编号。
export const legacyRouteGrid = { cols: 4, rows: 2 };
function routeIn(n: number, count: number) {
  return Number.isInteger(n) && n >= 0 && n < count;
}
function routeUnique(ids: number[], count: number) {
  return ids.every(i => routeIn(i, count)) && new Set(ids).size === ids.length;
}
function routeToggle(ids: number[], id: number) {
  return ids.includes(id) ? ids.filter(n => n !== id) : [...ids, id];
}

// 旧地图按顺时针给出四个房位。缺方位的地图须列明房位，不从住户顺序猜。
export function roomSides(map: Extract<RouteTool['map'], { kind: 'homes' }>) {
  return map.sides ?? ['北', '东', '南', '西'];
}

export function routeStart({ map: m }: RouteTool): number[] {
  switch (m.kind) {
    case 'cube': return [0];
    case 'face': return [0, -1];
    case 'compass': return [m.top, -1];
    case 'split': return [-1, 0, 0];
    case 'plan': return Array(9).fill(-1);
    case 'homes': return Array(m.places.length).fill(-1);
    default: return [];
  }
}

// 点中一格即可提起整块。只平移副本，原图和分割线始终保留。
export function routePiece(cuts: number[], cell: number, { cols, rows } = legacyRouteGrid) {
  let x = cell % cols, end = x + 1, y = Math.floor(cell / cols), bottom = y + 1;
  while (x > 0 && !cuts.includes(x - 1)) x--;
  while (end < cols && !cuts.includes(end - 1)) end++;
  while (y > 0 && !cuts.includes(cols + y - 2)) y--;
  while (bottom < rows && !cuts.includes(cols + bottom - 2)) bottom++;
  return { x, y, w: end - x, h: bottom - y };
}
function routePath(path: number[], count: number) {
  return path.length <= 48 && path.every((n, i) => routeIn(n, count) && path[i - 1] !== n);
}

export function routeValid({ map: m }: RouteTool, v: number[]): boolean {
  if (!Array.isArray(v) || v.length > 384 || !v.every(Number.isInteger)) return false;
  switch (m.kind) {
    case 'face': return v.length === 2 && routeIn(v[0], 4) && routeIn(v[1] + 1, 3);
    case 'compass': return v.length === 2 && routeIn(v[0], 4) && routeIn(v[1] + 1, 5);
    case 'cube': return routeIn(v[0], 4) && routeUnique(v.slice(1), 8);
    case 'walk': return routePath(v, m.points.length);
    case 'edges': return routeUnique(v, m.segments.length);
    case 'join': {
      const n = m.points.length;
      return routeUnique(v, n * n) && v.every(k => Math.floor(k / n) < k % n);
    }
    case 'split': {
      const { cols, rows } = m.grid ?? legacyRouteGrid;
      if (v.length < 3 || !routeUnique(v.slice(3), cols + rows - 2)) return false;
      if (v[0] === -1) return v[1] === 0 && v[2] === 0;
      const { w, h } = routePiece(v.slice(3), v[0], m.grid);
      return routeIn(v[0], cols * rows) && routeIn(v[1], cols + 1 - w) && routeIn(v[2], rows + 1 - h);
    }
    case 'homes': return v.length === m.places.length && routeUnique(v.filter(i => i !== -1), m.places.length);
    case 'plan': return v.length >= 9 && routeUnique(v.slice(0, 9).filter(i => i !== -1), m.places.length)
      && routePath(v.slice(9), 9);
  }
}

/** 转向用 ±1；标点、选边或路线传索引；连线传一对端点；摆放传标签和位置。 */
export function routeMove(tool: RouteTool, v: number[], input: number[]): number[] | undefined {
  const m = tool.map, [a, b, c] = input;
  if (!routeValid(tool, v) || !Array.isArray(input) || !input.length || input.length > 3 || !input.every(Number.isInteger)) return;
  const single = input.length === 1;
  let next: number[];
  switch (m.kind) {
    case 'compass':
    case 'cube':
    case 'face':
      if (single && Math.abs(a) === 1) {
        const turn = (v[0] + a + 4) % 4;
        next = m.kind === 'cube' ? [turn, ...v.slice(1)] : [turn, -1];
      } else if (input.length === 2 && a === 0 && m.kind === 'cube' && routeIn(b, 8)) {
        next = [v[0], ...routeToggle(v.slice(1), b)];
      } else if (input.length === 2 && a === 0 && m.kind !== 'cube' && routeIn(b, m.kind === 'compass' ? 4 : 2)) {
        next = [v[0], v[1] === b ? -1 : b];
      } else return;
      break;
    case 'walk':
      if (!single) return;
      next = [...v, a];
      break;
    case 'edges':
      if (!single) return;
      next = routeToggle(v, a);
      break;
    case 'join':
      if (input.length !== 2 || !routeIn(a, m.points.length) || !routeIn(b, m.points.length) || a === b) return;
      next = routeToggle(v, Math.min(a, b) * m.points.length + Math.max(a, b));
      break;
    case 'split': {
      const { cols, rows } = m.grid ?? legacyRouteGrid;
      if (single && routeIn(a, cols + rows - 2)) next = [-1, 0, 0, ...routeToggle(v.slice(3), a)];
      else if (input.length === 3 && routeIn(a, cols * rows)) next = [a, b, c, ...v.slice(3)];
      else return;
      break;
    }
    case 'plan':
    case 'homes': {
      if (m.kind === 'plan' && single) {
        next = [...v, a];
        break;
      }
      const count = m.kind === 'plan' ? 9 : m.places.length;
      if (input.length !== 2 || !routeIn(a, m.places.length) || !routeIn(b, count)) return;
      const from = v.slice(0, count).indexOf(a);
      next = [...v];
      if (from >= 0) next[from] = v[b];
      next[b] = from === b ? -1 : a;
      break;
    }
  }
  return routeValid(tool, next) && next.join() !== v.join() ? next : undefined;
}
