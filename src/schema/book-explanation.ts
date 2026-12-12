/** 教材资源包里给孩子播放的讲解。坐标相对整张 PDF，移格按原图从上到下、从左到右编号。每一步由同一句配音的起点触发。 */
import { z } from 'zod';
import { PermilleBoxSchema } from './regions.ts';

const name = z.string().min(1).max(80);
const box = PermilleBoxSchema.refine(b => b[0] < b[2] && b[1] < b[3], '讲解框须有宽高');
const count = z.int().min(1).max(32);
const cell = z.int().min(0).max(1023);
const delta = z.int().min(-31).max(31);
const point = z.tuple([z.number().min(0).max(32), z.number().min(0).max(32)]);
const grid = z.strictObject({
  box, rows: z.array(z.tuple([z.int().min(0).max(31), count])).min(1).max(32),
  cut: z.strictObject({ line: z.tuple([point, point]), cells: z.array(cell).min(1).max(1024), pivot: point, to: point, quarters: z.int().min(-2).max(2) }).optional(),
});
const step = z.strictObject({
  say: z.string().min(1).max(240), caption: z.string().min(1).max(240).optional(),
  /** 点中这组框可以从这一步开始。light 只在当前一步描亮。 */
  hit: name.optional(), light: z.array(name).max(64).optional(),
  /** 本步在原页上已经连好的端点，以及涂红的椭圆（如消寒图的花瓣）。 */
  links: z.array(z.tuple([name, name])).max(64).optional(), tint: z.array(name).max(64).optional(),
  write: z.array(z.strictObject({ at: name, text: z.string().min(1).max(40) })).max(32).optional(),
  paper: z.string().min(1).max(100).optional(),
  jump: z.strictObject({ from: name, to: name, label: z.string().min(1).max(8) }).optional(),
  groups: z.strictObject({ each: count, from: count, to: count }).optional(),
  /** 每步给本幅图的完整姿势。原始编号在平移、换讲法、倒回时都不变。 */
  grid: z.strictObject({ id: name, cut: z.enum(['line', 'move', 'joined']).optional(), lit: z.array(cell).max(1024).optional(), moves: z.array(z.tuple([cell, delta, delta])).max(1024).optional() }).optional(),
});
export const BookExplanationSchema = z.strictObject({
  targets: z.record(name, z.array(box).min(1).max(128)).optional(),
  grids: z.record(name, grid).optional(),
  methods: z.array(z.strictObject({ id: name, name, steps: z.array(step).min(1).max(160) })).min(1).max(12),
});
export type BookExplanation = z.infer<typeof BookExplanationSchema>;

/** 孩子在书页上提问时定格的位置。讲稿和题面由服务端从同版教材取，客户端只给位置和播放状态。 */
export const BookGuidePositionSchema = z.object({
  base: z.string().min(1).max(1024), revision: z.string().regex(/^[a-f0-9]{16}$/), page: z.int().positive(), generation: z.uuid().optional(),
  id: name, method: name, from: z.int().min(0).max(159), step: z.int().min(0).max(159),
  fraction: z.number().min(0).max(1), audio: z.boolean(), done: z.boolean(), closed: z.literal(true).optional(),
}).refine(p => p.from <= p.step);
export type BookGuidePosition = z.infer<typeof BookGuidePositionSchema>;

/** 文件过了形状检查，再核对它引的原格、图、位置。移格的末帧仍是同一批互不重叠的小方格。 */
export function explanationProblems(e: BookExplanation, regions: readonly { id: string }[]): string[] {
  const errors: string[] = [];
  if (new Set(e.methods.map(m => m.id)).size !== e.methods.length) errors.push('讲法编号重复');
  for (const m of e.methods) for (const [i,s] of m.steps.entries()) {
    const problem = (message: string) => errors.push(m.name + '第 ' + (i + 1) + ' 步，' + message);
    const targets = [...(s.light ?? []), ...(s.tint ?? []), ...(s.links ?? []).flat(), ...(s.hit ? [s.hit] : []), ...(s.jump ? [s.jump.from, s.jump.to] : [])];
    if (targets.some(k => !Object.hasOwn(e.targets ?? {}, k))) problem('讲解找不到原图位置');
    if (s.write?.some(w => !regions.some(r => r.id === w.at))) problem('讲解找不到示范格');
    if (!s.grid) continue;
    const g = e.grids?.[s.grid.id];
    if (!g || !Object.hasOwn(e.grids ?? {}, s.grid.id)) { problem('讲解找不到方格图'); continue; }
    const cells = g.rows.flatMap(([x, n], y) => Array.from({ length: n }, (_, i) => [x + i, y]));
    const width = Math.max(...g.rows.map(([x, n]) => x + n));
    const moves = s.grid.moves ?? [];
    if (s.grid.cut) {
      const cut = g.cut;
      if (!cut || moves.length || new Set(cut.cells).size !== cut.cells.length || cut.cells.some(i => !cells[i])) { problem('切下的方格与图不符'); continue; }
      const angle = cut.quarters * Math.PI / 2, cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle));
      for (const i of cut.cells) {
        const [x, y] = cells[i], dx = x + .5 - cut.pivot[0], dy = y + .5 - cut.pivot[1];
        cells[i] = [cut.to[0] + cos * dx - sin * dy - .5, cut.to[1] + sin * dx + cos * dy - .5];
      }
    }
    if (new Set(moves.map(([i]) => i)).size !== moves.length || s.grid.lit?.some(i => i >= cells.length)) problem('讲解的方格编号有误');
    for (const [i, dx, dy] of moves) {
      const c = cells[i];
      if (!c) { problem('讲解要移动的方格不存在'); continue; }
      c[0] += dx; c[1] += dy;
    }
    if (new Set(cells.map(c => c.join(','))).size !== cells.length || cells.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= width || y < 0 || y >= g.rows.length)) problem('讲解移格后有重叠或超出图框');
  }
  return errors;
}
