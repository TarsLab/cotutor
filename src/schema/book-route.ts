/**
 * 随书方向、路线和几何点线题的起手图。地点按示意图空间标注，不能把示范路径或分割结果交给孩子。
 * 画布宽 1100、高 700。坐标描述位置，编号按题图排，经过顺序、连哪两个点、房间归谁由实际操作决定。
 */
import { legacyRouteGrid } from './book-route-moves.ts';
import { z } from 'zod';

const label = z.string().trim().min(1).max(8);
const labels = z.array(label).min(2).max(9).refine(ls => new Set(ls).size === ls.length);
const point = z.tuple([z.int().min(45).max(1055), z.int().min(40).max(660), label]);
const points = z.array(point).min(2).max(24).refine(a => new Set(a.map(p => p[2])).size === a.length &&
  a.every(([x, y], i) => a.slice(0, i).every(([u, v]) => Math.hypot(x - u, y - v) >= 70)));
const bound = z.number().min(0).max(1000);
const crop = z.tuple([bound, bound, bound, bound]).refine(([x, y, r, b]) => r > x && b > y);
const side = z.int().min(0).max(3);
const index = z.int().min(0).max(23);
const tuple = z.tuple([index, index]);
const map = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('face'), places: labels.refine(ls => ls.length === 4) }),
  z.strictObject({ kind: z.literal('compass'), top: side }),
  z.strictObject({ kind: z.literal('plan'), places: labels }),
  z.strictObject({ kind: z.literal('homes'), center: label, places: labels.max(4),
    sides: z.array(z.enum(['北', '东', '南', '西'])).min(2).max(4).optional() }),
  z.strictObject({ kind: z.literal('walk'), view: z.enum(['campus', 'river', 'floor']), points, crop: crop.optional() }),
  z.strictObject({ kind: z.literal('edges'), points, segments: z.array(tuple).min(2).max(36) }),
  z.strictObject({ kind: z.literal('join'), points }),
  z.strictObject({ kind: z.literal('split'), parts: z.int().min(2).max(81),
    grid: z.strictObject({ cols: z.int().min(1).max(9), rows: z.int().min(1).max(9) }).optional() }),
  z.strictObject({ kind: z.literal('cube') }),
]).refine(m => {
  if (m.kind === 'split') {
    const { cols, rows } = m.grid ?? legacyRouteGrid;
    return !(cols * rows % m.parts);
  }
  if (m.kind === 'homes') return !m.places.includes(m.center) &&
    (m.sides ? m.sides.length === m.places.length && new Set(m.sides).size === m.sides.length : m.places.length === 4);
  if (m.kind === 'walk' && m.crop) return m.view === 'floor';
  if (m.kind !== 'edges') return true;
  const seen = new Set<string>();
  for (const [a, b] of m.segments) {
    const key = Math.min(a, b) + '.' + Math.max(a, b);
    if (a === b || !m.points[a] || !m.points[b] || seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}, '请核对地点名称或图形的线段端点');

export const RouteToolSchema = z.strictObject({
  mode: z.literal('route'), instruction: z.string().trim().min(1).max(55), map,
});
export type RouteTool = z.infer<typeof RouteToolSchema>;
