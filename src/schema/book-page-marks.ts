/**
 * 原页铺开时一次取得本题的印刷标记。位置按原书千分比，格序从本题各组展开后自零起算。
 * 描述几何、标签、接讲顺序、帮助范围和原笔呈现方式，不携带解答、可执行脚本或别题的笔迹键。
 */
import * as z from 'zod';
import type { PermilleBox } from './regions.ts';

const position = z.number().min(0).max(1000);
const point = z.tuple([position, position]);
const box = z.tuple([position, position, position, position]).refine(([l, t, r, b]) => l < r && t < b);
const index = z.int().min(0).max(1439);
const flag = z.literal(true).optional();
const label = z.string().trim().min(1).max(200);
const cue = z.strictObject({ label, start: z.int().min(0).max(159) });

export const PageMarksSchema = z.strictObject({
  title: label,
  // 默认按原题顺序续讲。next 按触点序号寻址，null 表示讲完即停，禁止回跳。
  next: z.array(z.int().min(0).max(159).nullable()).min(1).max(160).optional(),
  resume: z.enum(['intro', 'always']).optional(),
  // 追问裁图只能取本页原图、当前触点或按本题格组选择的框。
  crop: z.union([z.literal('target'), z.strictObject({ bottom: position }),
    z.strictObject({ groups: z.array(box).min(1).max(160) })]).optional(),
  // 只记录孩子已获得的帮助，不授予读写或揭晓权限。未指定时按逐拍揭晓记录。
  help: z.union([z.enum(['guideAll', 'fillAll', 'rowPrefix']),
    z.strictObject({ onlyRevealed: index }), z.strictObject({ omitResult: index }),
    z.strictObject({ lastResultStep: z.int().min(0).max(63) })]).optional(),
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
export function marksProblem(marks: PageMarks, groups: string[][], starts: number[], area: PermilleBox): string | undefined {
  if (marks.next && (marks.next.length !== starts.length ||
    marks.next.some((next, i) => next !== null && (next <= i || next >= starts.length))))
    return '续讲只可指向本题后续触点';
  const crop = marks.crop;
  if (typeof crop === 'object') {
    const [left, top, right, bottom] = area;
    if ('bottom' in crop) {
      if (crop.bottom <= top || crop.bottom > bottom) return '裁图下沿必须落在题内';
    } else {
      // 量出的作答线可略越过题框，裁图中心仍须在本题内，宽高也不能超过整题。
      if (crop.groups.length !== groups.length) return '裁图须与本题格组一一对应';
      if (crop.groups.some(([l, t, r, b]) => r - l > right - left || b - t > bottom - top ||
        (l + r) / 2 < left || (l + r) / 2 > right || (t + b) / 2 < top || (t + b) / 2 > bottom))
        return '裁图不属于本题';
    }
  }
  const help = marks.help;
  if (typeof help === 'object' && ('onlyRevealed' in help && help.onlyRevealed >= starts.length ||
    'omitResult' in help && help.omitResult >= groups.flat().length)) return '帮助记录超出本题范围';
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
