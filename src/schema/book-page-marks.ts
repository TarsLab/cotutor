/**
 * 原页铺开时一次取得本题的印刷标记。位置按原书千分比，格序从本题各组展开后自零起算。
 * 只描述几何、标签和笔迹呈现方式，不携带解答、可执行脚本或别题的笔迹键。
 */
import * as z from 'zod';

const position = z.number().min(0).max(1000);
const point = z.tuple([position, position]);
const box = z.tuple([position, position, position, position]).refine(([l, t, r, b]) => l < r && t < b);
const index = z.int().min(0).max(1439);
const flag = z.literal(true).optional();
const label = z.string().trim().min(1).max(200);
const cue = z.strictObject({ label, start: z.int().min(0).max(159) });

export const PageMarksSchema = z.strictObject({
  title: label,
  column: flag,
  rightMargin: flag,
  centerFirst: flag,
  stamp: z.literal('flower').optional(),
  underline: flag,
  labels: z.array(z.strictObject({ before: label, after: label })).min(1).max(64).optional(),
  targets: z.array(cue.extend({ box })).min(1).max(32).optional(),
  rows: z.array(cue.extend({ y: position })).min(1).max(64).optional(),
  cells: z.array(index).min(1).max(1440).optional(),
  checkbox: flag,
  resized: z.array(index).min(1).max(1440).optional(),
  merge: z.array(z.array(index).min(2).max(32)).min(1).max(128).optional(),
  paints: z.array(z.strictObject({
    index, count: z.int().min(2).max(36), centers: z.tuple([position, position, position]).refine(([a, b]) => a < b),
  })).min(1).max(64).optional(),
  grid: z.strictObject({
    cols: z.int().min(1).max(100), rows: z.int().min(1).max(100), boxes: z.array(box).min(1).max(64),
  }).optional(),
  // 每个起点给出所有候选终点，选择只来自本题实际笔迹。source 是原笔记号，998 表示单点配对。
  links: z.array(z.strictObject({
    index, source: z.int().min(0).max(998), from: point, to: z.array(point).min(1).max(64),
    width: z.number().min(1).max(4),
  })).min(1).max(64).optional(),
});
export type PageMarks = z.infer<typeof PageMarksSchema>;

// 在已知原题格组和主讲起点后再核对。涂色区按本题独立记录区寻址，不能越过本题读写。
export function marksProblem(marks: PageMarks, groups: string[][], starts: number[]): string | undefined {
  const n = groups.flat().length;
  for (const list of [marks.cells, marks.resized, marks.merge?.flat(), marks.links?.map(l => l.index)]) {
    if (list && (new Set(list).size !== list.length || list.some(i => i < 0 || i >= n)))
      return '原页笔迹引用了重复或越界的格序';
  }
  if (marks.labels && marks.labels.length !== n || marks.grid && marks.grid.boxes.length !== n)
    return '原页格框或标签数与格数不符';
  if (marks.resized?.some(i => !marks.cells?.includes(i))) return '调整大小的答格必须印在原页';
  if (marks.rows?.some(row => !starts.includes(row.start)) || marks.targets?.some(t => !starts.includes(t.start)))
    return '原页跟学入口必须指向本题主讲起点';
}
