/**
 * 手写区共用的整笔橡皮。按屏幕像素算距离，让原页缩放、横竖屏和放大格手感一致。
 * 两次采样之间笔尖也扫过纸面，不能只检查两端，否则快速划过一条线会漏擦。
 */
type Point = [number, number];
export type PencilPoint = { x: number; y: number; sx: number; sy: number };
export const ERASER_RADIUS = 10;

function near(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= ERASER_RADIUS ** 2;
}

// 两段相交或至少有一端在另一段的半径内。零长线段兼容点按和旧笔迹里的点。
function touches(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  if (Math.max(ax, bx) + ERASER_RADIUS < Math.min(cx, dx) || Math.max(cx, dx) + ERASER_RADIUS < Math.min(ax, bx) ||
      Math.max(ay, by) + ERASER_RADIUS < Math.min(cy, dy) || Math.max(cy, dy) + ERASER_RADIUS < Math.min(ay, by)) return false;
  const side = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const other = (x: number, y: number) => (dx - cx) * (y - cy) - (dy - cy) * (x - cx);
  return (side(cx, cy) * side(dx, dy) < 0 && other(ax, ay) * other(bx, by) < 0) ||
    near(ax, ay, cx, cy, dx, dy) || near(bx, by, cx, cy, dx, dy) ||
    near(cx, cy, ax, ay, bx, by) || near(dx, dy, ax, ay, bx, by);
}

export function eraseStrokes(ink: Point[][], to: PencilPoint, from: PencilPoint = to) {
  const { sx, sy } = to;
  const kept = ink.filter(line => !line.some(([x, y], i) => {
    const [a, b] = line[i - 1] ?? line[i];
    return touches(from.x * sx, from.y * sy, to.x * sx, to.y * sy, a * sx, b * sy, x * sx, y * sy);
  }));
  return kept.length === ink.length ? ink : kept;
}
