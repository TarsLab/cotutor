/**
 * 语文跟学的手走的路线。讲稿只写一条 SVG 路径，这里取成一串点，再把手指的位置换成走了几成。
 * 手指偏离路线时按切线方向的投影算，弯路、折角都能一直往前走。只算几何，不碰界面。
 */
export type Point = [number, number];
export interface Route { points: Point[]; length: number }

export function routeOf(points: Point[]): Route {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return { points, length };
}

/** 走了 f 时在哪。各段按长度算，长短不一的点串也走得匀 */
export function routeAt({ points, length }: Route, f: number): Point {
  let left = Math.max(0, Math.min(1, f)) * length;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], d = Math.hypot(bx - ax, by - ay);
    if (left <= d && d) return [ax + (bx - ax) * left / d, ay + (by - ay) * left / d];
    left -= d;
  }
  return points.at(-1)!;
}

/** 从 f 往后还没走的那一段 */
export function routeRest(route: Route, f: number): Point[] {
  if (f <= 0) return route.points;
  let left = f * route.length;
  const out: Point[] = [routeAt(route, f)];
  for (let i = 1; i < route.points.length; i++) {
    const [ax, ay] = route.points[i - 1], [bx, by] = route.points[i];
    left -= Math.hypot(bx - ax, by - ay);
    if (left < -.01) out.push(route.points[i]);
  }
  return out;
}

/** 手指在 to，原来走了 f，现在走到几成。只在原处前后挪，路线拐回来时不会跳到另一段。 */
export function routeFollow(route: Route, f: number, to: Point): number {
  const { length } = route;
  if (!length) return 1;
  const step = length / 60, near = Math.min(1, length / 100);
  let s = f * length;
  for (let i = 0; i < 150; i++) {
    const p = routeAt(route, s / length), a = routeAt(route, (s - near) / length), b = routeAt(route, (s + near) / length);
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const along = ((to[0] - p[0]) * (b[0] - a[0]) + (to[1] - p[1]) * (b[1] - a[1])) / span;
    if (Math.abs(along) < .4) break;
    const next = Math.max(0, Math.min(length, s + Math.max(-step, Math.min(step, along))));
    if (next === s) break;
    s = next;
  }
  return s / length;
}

export function routeBox(points: readonly Point[], pad = 0): [number, number, number, number] {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}

/** 加一条线以后还剩哪几条。连线一头只留一条；排序每样最多两条、不绕成圈，挤掉的是先画的。同一条再拖一次就擦掉。 */
export function joined(links: readonly [string, string][], [a, b]: [string, string], chain: boolean): [string, string][] {
  if (!chain) return [...links.filter(l => l[0] !== a && l[1] !== b), [a, b]];
  const same = links.filter(l => !(l.includes(a) && l.includes(b)));
  if (same.length < links.length) return same;
  let kept = [...links];
  for (const e of [a, b]) if (kept.filter(l => l.includes(e)).length > 1) kept.splice(kept.findIndex(l => l.includes(e)), 1);
  const reach = new Set([a]), ring: [string, string][] = [];
  for (let grew = true; grew;) { grew = false; for (const l of kept) if (reach.has(l[0]) !== reach.has(l[1])) { l.forEach(e => reach.add(e)); ring.push(l); grew = true; } }
  if (reach.has(b)) { const first = kept.find(l => ring.includes(l)); kept = kept.filter(l => l !== first); }
  return [...kept, [a, b]];
}
