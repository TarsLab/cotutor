/**
 * 人教数学二上第 76 页的三幅方格图。舞台和老师按同一套格坐标还原点排、移排和切拼。
 * 用原图和示范动作识别小问，避免别的方格题误开。随课状态内联到孩子端。
 */
import type { BookCutPose, BookExplanation, BookGridMode, BookGridPose } from '../../schema/index.ts';

export const cutStart: BookCutPose = { x: 0, y: 1, turns: 0 };
export const gridLabels: Record<BookGridMode, string> = { rows: '数一数', slide: '移一移', stair: '拼一拼' };

export function gridMode(pose: BookGridPose): BookGridMode {
  return 'rows' in pose ? 'rows' : 'shift' in pose ? 'slide' : 'stair';
}

export function gridStart(mode: BookGridMode): BookGridPose {
  return mode === 'rows' ? { rows: [] } : mode === 'slide' ? { shift: 0 } : cutStart;
}

type Tile = [number, number];
const stairRows: Tile[] = [[4, 1], [3, 3], [2, 5], [1, 7], [0, 9]];
const stairTiles = stairRows.flatMap(([x, n], y) => Array.from({ length: n }, (_, i): Tile => [x + i, y]));
const looseCells = stairTiles.flatMap(([x], i) => x < 4 ? [i] : []);

/** 格子编号从上到下、从左到右。点亮整排和挪动整块都只关心哪些格子，不依赖列举次序。 */
function gridRange(ids: number[] | undefined, first: number, count: number) {
  return ids?.length === count && new Set(ids).size === count && ids.every(i => i >= first && i < first + count);
}

export function practiceGrid(script: BookExplanation | undefined, start: number): BookGridMode | undefined {
  const steps = script?.methods[0]?.steps, step = steps?.[start], cue = step?.grid;
  if (!step || !cue || (start && !step.hit)) return;
  if (cue.cut) return cutGrid(script, start) ? 'stair' : undefined;
  const grid = script?.grids?.[cue.id], next = steps?.[start + 1], demo = next?.grid;
  if (!grid || grid.cut || grid.rows.length !== 4 || grid.rows.some(([, n]) => n !== 8) || cue.moves?.length) return;
  if (step.partSteps === 1 || next?.hit || demo?.id !== cue.id || demo.cut) return;
  if (grid.rows.every(([x]) => x === 0) && gridRange(cue.lit, 0, 8) && gridRange(demo.lit, 0, 32) && !demo.moves?.length)
    return 'rows';
  if (grid.rows.every(([x], i) => x === (i === 0 || i === 3 ? 1 : 0)) && gridRange(cue.lit, 8, 16)
      && gridRange(demo.moves?.map(([i]) => i), 8, 16) && demo.moves?.every(([, dx, dy]) => dx === 1 && dy === 0))
    return 'slide';
}

export function cutGrid(script: BookExplanation | undefined, start: number) {
  const step = script?.methods[0]?.steps[start], cue = step?.grid;
  if (cue?.cut !== 'line' || (start && !step?.hit)) return;
  const grid = script?.grids?.[cue.id], cut = grid?.cut;
  if (!grid || !cut || grid.rows.length !== stairRows.length ||
      !grid.rows.every(([x, n], i) => x === stairRows[i][0] && n === stairRows[i][1])) return;
  if (cut.cells.length !== looseCells.length || !looseCells.every(i => cut.cells.includes(i))) return;
  const [a, b] = cut.line;
  if (a[0] !== 4 || b[0] !== 4 || Math.min(a[1], b[1]) !== 1 || Math.max(a[1], b[1]) !== 5) return;
  // 原图和演示落位都按格线坐标，允许编稿人换旋转中心，只要终点还是右上方的缺口。
  if (cut.quarters !== -1 || cut.to[0] - cut.pivot[1] !== 4 || cut.to[1] + cut.pivot[0] !== 4) return;
  return grid;
}

/** 在活动块的 4×4 外框内旋转，再放到纸上。格子即使被挡住也不从原来的两块中移除。 */
export function cutTiles(pose: BookCutPose) {
  const fixed = stairTiles.filter(([x]) => x >= 4);
  const moving = looseCells.map((i): Tile => {
    let [x, y] = stairTiles[i];
    x -= cutStart.x;
    y -= cutStart.y;
    for (let n = 0; n < pose.turns; n++) [x, y] = [y, 3 - x];
    return [pose.x + x, pose.y + y];
  });
  const overlap = moving.filter(([x, y]) => fixed.some(([a, b]) => a === x && b === y));
  // 两块合计恰好 25 格，框外和重叠各一格，右上角就各留一个空位。
  const gaps = overlap.length + moving.filter(([x, y]) => x < 4 || x >= 9 || y < 0 || y >= 5).length;
  return { fixed, moving, overlap, gaps, square: gaps === 0 };
}
