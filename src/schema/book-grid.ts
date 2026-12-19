/**
 * 随书教具只在主讲法的小问起点声明。按本段演示核对能动的排或拼块，供装包检查、课本摘要和老师备课共用。
 * 对孩子只公开原图和操作所需的部分。切拼的转法、落点和目标区域留在讲稿里。
 */
import { z } from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { legacyGrid } from './book-grid-legacy.ts';

type Grid = NonNullable<BookExplanation['grids']>[string];
type Cue = NonNullable<BookExplanation['methods'][number]['steps'][number]['grid']>;
type Point = [number, number];
const index = z.int().min(0).max(31);
const rows = z.array(z.tuple([index, z.int().min(1).max(32)])).min(1).max(32).refine(r => r.every(([x, n]) => x + n <= 32));
const edge = z.int().min(0).max(32), point = z.tuple([edge, edge]);
export const BookGridToolSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('rows'), rows }),
  z.strictObject({ mode: z.literal('slide'), rows, moving: z.array(index).min(1).max(31) }),
  z.strictObject({ mode: z.literal('stair'), rows, cells: z.array(z.int().min(0).max(1023)).min(1).max(1023),
    line: z.tuple([point, point]), shape: z.enum(['square', 'rectangle']) }),
]).refine(t => {
  if (t.mode === 'rows') return true;
  if (t.mode === 'slide') {
    if (!t.moving.length || t.moving.length >= t.rows.length || t.moving.some((r, i) => !t.rows[r] || r !== t.moving[0] + i)) return false;
    const a = t.rows[t.moving[0]][0], b = t.rows.find((_, i) => !t.moving.includes(i))![0];
    return a !== b && t.rows.every(([x, n], i) => x === (t.moving.includes(i) ? a : b) && n === t.rows[0][1]);
  }
  const n = t.rows.reduce((count, [, size]) => count + size, 0);
  return t.cells.length < n && new Set(t.cells).size === t.cells.length && t.cells.every(i => i < n);
});
export type BookGridTool = z.infer<typeof BookGridToolSchema>;

/** 演示与目标区域以同一组格心计算，旋转方向遵循书页坐标（向下为正）。 */
export function gridCells(g: Grid, cut?: Grid['cut']): Point[] {
  const cells = g.rows.flatMap(([x, n], y) => Array.from({ length: n }, (_, i): Point => [x + i, y]));
  if (cut) {
    const angle = cut.quarters * Math.PI / 2, cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle));
    for (const i of cut.cells) {
      if (!cells[i]) continue;
      const [x, y] = cells[i], dx = x + .5 - cut.pivot[0], dy = y + .5 - cut.pivot[1];
      cells[i] = [cut.to[0] + cos * dx - sin * dy - .5, cut.to[1] + sin * dx + cos * dy - .5];
    }
  }
  return cells;
}

function joined(g: Grid) {
  const cells = gridCells(g, g.cut), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  const x = Math.min(...xs), y = Math.min(...ys), width = Math.max(...xs) - x + 1, height = Math.max(...ys) - y + 1;
  if (cells.some(([a, b]) => !Number.isInteger(a) || !Number.isInteger(b)) ||
      x < 0 || y < 0 || x + width > Math.max(...g.rows.map(([a, n]) => a + n)) || y + height > g.rows.length ||
      width * height !== cells.length || new Set(cells.map(c => c.join())).size !== cells.length) return;
  return { x, y, width, height };
}

/** 切线必须沿格边穿过两块之间的全部接缝，线两边各连成一块。 */
function separates(g: Grid, cut: NonNullable<Grid['cut']>) {
  const [[x, y], [a, b]] = cut.line;
  if ((x === a) === (y === b)) return false;
  const vertical = x === a, boundary = vertical ? x : y;
  const from = vertical ? Math.min(y, b) : Math.min(x, a), to = vertical ? Math.max(y, b) : Math.max(x, a);
  const ids = new Set(cut.cells), points = gridCells(g);
  const before = (p: Point) => (vertical ? p[0] : p[1]) < boundary;
  const side = before(points[cut.cells[0]]);
  if (!points.every((p, i) => (before(p) === side) === ids.has(i))) return false;
  const occupied = new Set(points.map(p => p.join()));
  let seams = 0;
  for (const [col, row] of points) {
    if ((vertical ? col : row) !== boundary || !occupied.has((vertical ? [col - 1, row] : [col, row - 1]).join())) continue;
    if ((vertical ? row : col) < from || (vertical ? row : col) >= to) return false;
    seams++;
  }
  if (seams !== to - from) return false;
  // 每排裁开后仍是连续的一段。上下两排有公共列，整块才连得起来。
  for (const left of [true, false]) {
    let previous: { row: number; first: number; end: number } | undefined;
    for (const [row, [col, n]] of g.rows.entries()) {
      if (!vertical && (row < boundary) !== left) continue;
      const first = vertical && !left ? Math.max(boundary, col) : col;
      const end = vertical && left ? Math.min(boundary, col + n) : col + n;
      if (first >= end) continue;
      if (previous && (previous.row + 1 !== row || previous.end <= first || end <= previous.first)) return false;
      previous = { row, first, end };
    }
  }
  return true;
}

function sameIds(a: number[] | undefined, b: number[]) {
  const ids = new Set(a);
  return a?.length === b.length && ids.size === b.length && b.every(i => ids.has(i));
}

/** 旧包没有声明。只对照当时的原图和示范，其他未声明的讲稿照常播放。 */
function original(e: BookExplanation, start: number, g: Grid, cue: Cue): Cue['tool'] {
  const steps = e.methods[0].steps, hits = steps.filter(s => s.hit);
  if (steps.some(s => s.grid?.tool) || hits.length !== 3) return;
  const modes = ['rows', 'slide', 'stair'] as const;
  const match = modes.every((mode, i) => {
    const id = hits[i].grid?.id, actual = id && e.grids?.[id]?.rows, old = legacyGrid(mode).rows;
    return actual && actual.length === old.length && old.every(([x, n], j) => actual[j][0] === x && actual[j][1] === n);
  });
  if (!match) return;
  const mode = modes[hits.indexOf(steps[start])];
  if (mode === 'stair') {
    const old = legacyGrid(mode);
    if (old.mode === 'stair' && g.cut && sameIds(g.cut.cells, old.cells)
      && g.cut.quarters === -1 && g.cut.to[0] - g.cut.pivot[1] === 4 && g.cut.to[1] + g.cut.pivot[0] === 4) return 'cut';
    return;
  }
  const next = steps[start + 1]?.grid;
  if (steps[start].partSteps === 1 || steps[start + 1]?.hit || next?.id !== cue.id || next.cut) return;
  const ids = (first: number, n: number) => Array.from({ length: n }, (_, i) => first + i);
  if (mode === 'rows' && sameIds(cue.lit, ids(0, 8)) && sameIds(next.lit, ids(0, 32))) return 'rows';
  if (mode === 'slide' && sameIds(cue.lit, ids(8, 16)) && sameIds(next.moves?.map(m => m[0]), ids(8, 16))) return 'slide';
}

function compileGrid(e: BookExplanation, start: number): BookGridTool | string | undefined {
  const steps = e.methods[0].steps, step = steps[start], cue = step?.grid;
  if (!cue) return;
  const g = e.grids?.[cue.id];
  if (!g || !Object.hasOwn(e.grids!, cue.id)) return '找不到教具的方格图';
  if (start && !step.hit) return '教具须放在小问起点';
  if (step.hit && steps.filter(s => s.hit === step.hit).length > 1) return '教具的小问触点不能重复';
  const next = steps.findIndex((s, i) => i > start && s.hit);
  const end = start + (step.partSteps ?? (steps.length - start));
  if (end > steps.length || (next >= 0 && next < end)) return '教具的示范不能跨到另一问，请核对 partSteps';
  const part = steps.slice(start, end).flatMap(s => s.grid?.id === cue.id ? [s.grid] : []);
  const kind = cue.tool ?? original(e, start, g, cue);
  if (!kind) return;
  if (g.rows.some(([x, n]) => x + n > 32)) return '方格教具的宽度不能超过32格';
  if (cue.moves?.length) return '方格教具须从原位开始';
  if (kind === 'cut') {
    const cut = g.cut;
    if (!cut || cue.cut !== 'line' || !part.some(p => p.cut === 'move') || part.some(p => p.moves?.length))
      return '切拼教具须从切线开始，并在本问示范整块移动';
    const target = joined(g);
    if (!target) return '切拼教具的示范须拼成完整的长方形或正方形';
    const parsed = BookGridToolSchema.safeParse({ mode: 'stair', rows: g.rows, cells: cut.cells, line: cut.line,
      shape: target.width === target.height ? 'square' : 'rectangle' });
    if (!parsed.success || !separates(g, cut)) return '切线应沿格边将原图分成相连的两块，活动格须与切线一致';
    return parsed.data;
  }
  if (g.cut || part.some(p => p.cut)) return '点排和平移教具不能使用切线';
  const moves = part.flatMap(p => p.moves?.length ? [p.moves] : []);
  if (kind === 'rows') return moves.length ? '点排教具不能同时移格' : { mode: 'rows', rows: g.rows };
  // 动哪几排、往哪个方向挪，由本问的整排平移示范决定，作者不用再写一份坐标。
  if (!moves.length) return '平移教具须在本问示范整排平移';
  const size = g.rows[0][1], moving = [...new Set(moves[0].map(([i]) => Math.floor(i / size)))].sort((a, b) => a - b);
  const tool = BookGridToolSchema.safeParse({ mode: 'slide', rows: g.rows, moving });
  if (!tool.success) return '平移须有等长的固定排和连续的活动排，各自对齐';
  const ids = moving.flatMap(row => Array.from({ length: size }, (_, i) => row * size + i));
  const dx = g.rows.find((_, i) => !moving.includes(i))![0] - g.rows[moving[0]][0];
  if (moves.some(ms => !sameIds(ms.map(m => m[0]), ids) || ms.some(([, x, y]) => x !== dx || y !== 0)))
    return '平移须把选中的整排一起水平移到与固定排对齐';
  return tool.data;
}

/** 装包归入原有讲稿校验，具体到哪种讲法的哪一步。 */
export function gridToolProblem(e: BookExplanation, start: number) {
  const result = compileGrid(e, start);
  if (typeof result === 'string') return result;
}

export function practiceGrid(e: BookExplanation | undefined, start: number) {
  if (!e) return;
  const result = compileGrid(e, start);
  if (typeof result !== 'string') return result;
}

export function gridTarget(e: BookExplanation, start: number) {
  const cue = e.methods[0].steps[start]?.grid;
  const g = cue?.cut === 'line' && e.grids?.[cue.id];
  if (g && g.cut) return joined(g);
}
