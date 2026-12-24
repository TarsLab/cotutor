/**
 * 孩子端和服务端共同推算方向与点线图，示范也用同一套操作。内联到孩子页，只依赖类型。
 * 点路径存有序位置；摆地点存每个格的编号；点线记选中次序。转立方体只改视角，不改已点过的角。
 */
import type { RouteTool } from './book-route.ts';

const routeDirs = ['北', '东', '南', '西'];
const routeCells = ['左上', '上中', '右上', '左中', '中央', '右中', '左下', '下中', '右下'];
const routeVertices = ['上层前左', '上层前右', '上层后右', '上层后左', '下层前左', '下层前右', '下层后右', '下层后左'];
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

export function routeStart({ map: m }: RouteTool): number[] {
  switch (m.kind) {
    case 'cube': return [0];
    case 'face': return [0, -1];
    case 'compass': return [m.top, -1];
    case 'split': return [-1, 0, 0];
    case 'plan': return Array(9).fill(-1);
    case 'homes': return Array(4).fill(-1);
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
    case 'homes': return v.length === 4 && routeUnique(v.filter(i => i !== -1), 4);
    case 'plan': return v.length >= 9 && routeUnique(v.slice(0, 9).filter(i => i !== -1), m.places.length)
      && routePath(v.slice(9), 9);
  }
}

// 屏幕上左转为 -1、右转为 +1。方向牌存的是上边方位的序号增量，牌左转时原来右边的字转到上边。
// 点按钮写动作和读动作讲给老师听，都用这个换算。
export function routeTurnDelta(tool: RouteTool, delta: number) {
  return tool.map.kind === 'compass' ? -delta : delta;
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
      const count = m.kind === 'plan' ? 9 : 4;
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

export function routeTrial({ map: m }: RouteTool): number[] {
  switch (m.kind) {
    case 'face': case 'compass': return [1];
    case 'cube': case 'homes': case 'plan': return [0, 0];
    case 'join': return [0, 1];
    default: return [0];
  }
}
function routeWalk(points: string[]) {
  return points.length ? (points.length > 10 ? '最近十处' : '从') + points.slice(-10).join(' → ') : '还没选起点';
}
export function routeWords(tool: RouteTool, v: number[], input?: number[]): string {
  if (!routeValid(tool, v)) return '';
  const m = tool.map, turn = input?.length === 1 ? (routeTurnDelta(tool, input[0]) > 0 ? '右转' : '左转') + '四分之一圈，' : '';
  switch (m.kind) {
    case 'face': return turn + '面朝' + m.places[v[0]] + (v[1] < 0 ? '' :
      '，伸出' + (v[1] ? '右' : '左') + '手，指向' + m.places[(v[0] + (v[1] ? 1 : 3)) % 4]);
    case 'compass': return turn + '上边是' + routeDirs[v[0]] +
      (v[1] < 0 ? '' : '，指着' + ['上', '右', '下', '左'][v[1]] + '边的' + routeDirs[(v[0] + v[1]) % 4]);
    case 'cube': {
      const selected = v.slice(1), corner = input?.[1];
      return turn + (corner === undefined ? '' : (selected.includes(corner) ? '点了' : '取消') + routeVertices[corner] + '角，')
        + '按原视角标了' + selected.length + '个角' + (selected.length ? '（' + selected.map(i => routeVertices[i]).join('、') + '）' : '');
    }
    case 'walk': return routeWalk(v.map(i => m.points[i][2]));
    case 'homes':
    case 'plan': {
      const slots = m.kind === 'homes' ? routeDirs : routeCells;
      const labels = v.slice(0, slots.length).flatMap((id, i) => id === -1 ? [] : [m.places[id] + '在' + slots[i]]);
      const placement = input?.length === 2 ? (v[input[1]] === input[0] ? '放入' : '取下') + m.places[input[0]] + '，' : '';
      const map = labels.length ? labels.join('、') : '还没放标签';
      return placement + map + (m.kind === 'plan' ? '，' + routeWalk(v.slice(9).map(i => m.places[v[i]] ?? routeCells[i])) : '');
    }
    case 'edges': case 'join': {
      const n = m.points.length;
      const name = (k: number) => {
        const [from, to] = m.kind === 'join' ? [Math.floor(k / n), k % n] : m.segments[k];
        return m.points[from][2] + '到' + m.points[to][2];
      };
      const step = input && (m.kind === 'edges' ? input[0] : Math.min(...input) * n + Math.max(...input));
      return (step === undefined || (m.kind === 'edges' ? !m.segments[step] : !routeIn(step, n * n)) ? '' : (v.includes(step) ? '选了' : '取消') + name(step) + '，')
        + '共' + v.length + '条' + (v.length ? '（' + v.slice(-8).map(name).join('、') + '）' : '');
    }
    case 'split': {
      const { cols } = m.grid ?? legacyRouteGrid;
      const name = (i: number) => i < cols - 1 ? '左起第' + (i + 1) + '条竖线' : '上起第' + (i + 2 - cols) + '条横线';
      const cuts = v.slice(3);
      const action = input?.length === 1 ? (cuts.includes(input[0]) ? '添了' : '擦掉') + name(input[0]) + '，' : '';
      const lines = cuts.length ? cuts.map(name).join('、') : '还没分割';
      if (v[0] === -1) return action + lines;
      const { x, y, w, h } = routePiece(cuts, v[0], m.grid);
      return lines + '，拿第' + (x + 1) + '列第' + (y + 1) + '行起的' + w + '列' + h + '行小块叠到第' + (v[1] + 1)
        + '列第' + (v[2] + 1) + '行';
    }
  }
}
