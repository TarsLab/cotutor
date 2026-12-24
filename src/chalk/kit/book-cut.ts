/**
 * 随书教具的起点和方格坐标。舞台、给老师的附图和课状态从同一处取初始摆法，不依赖示范落点。
 * 随课状态内联进孩子端。孩子动手的结果由课状态根据每步操作计算。
 */
import { petalMask } from '../../schema/book-petals.ts';
import { isWork, workStart } from '../../schema/book-work-moves.ts';
import type { BookCutPose, BookGridPose, BookGridTool, BookMathTool } from '../../schema/index.ts';

export const gridLabels: Record<BookMathTool['mode'], string> = {
  rows: '数一数', slide: '移一移', stair: '拼一拼', array: '圈一圈',
  groups: '摆一摆', jump: '跳一跳', share: '分一分', ride: '换一换',
  sort: '分一分', ruler: '量一量', route: '试一试', cards: '摆一摆',
  links: '连一连', petals: '染一染', mark: '圈一圈',
};

export function gridMode(pose: BookGridPose): BookMathTool['mode'] {
  if ('work' in pose) return pose.work;
  if ('marks' in pose) return 'mark';
  if ('lines' in pose) return 'links';
  if ('paint' in pose) return 'petals';
  if ('bands' in pose) return 'array';
  if ('groups' in pose) return 'groups';
  if ('jumps' in pose) return 'jump';
  if ('piles' in pose) return 'share';
  if ('cars' in pose) return 'ride';
  return 'rows' in pose ? 'rows' : 'shift' in pose ? 'slide' : 'stair';
}

type CutTool = Extract<BookGridTool, { mode: 'stair' }>;
type Tile = [number, number];

/** 活动块限定在自己的外框内旋转。每转四分之一圈交换框的宽高，左上角仍由摆法决定。 */
function cutParts(tool: CutTool) {
  const cells = new Set(tool.cells), moving: Tile[] = [], fixed: Tile[] = [];
  let x = Infinity, y = Infinity, right = 0, bottom = 0, id = 0;
  for (const [row, [start, count]] of tool.rows.entries()) {
    for (let col = start; col < start + count; col++) {
      if (!cells.has(id++)) { fixed.push([col, row]); continue; }
      moving.push([col, row]);
      x = Math.min(x, col); y = Math.min(y, row);
      right = Math.max(right, col + 1); bottom = Math.max(bottom, row + 1);
    }
  }
  return { fixed, moving, x, y, width: right - x, height: bottom - y };
}

export function gridStart(tool: BookMathTool): BookGridPose {
  if (isWork(tool)) return { work: tool.mode, values: workStart(tool) };
  if (tool.mode === 'mark') return { marks: [] };
  if (tool.mode === 'links') return { lines: tool.leaves.map(() => -1) };
  if (tool.mode === 'petals') return { paint: tool.flowers.map((f, i) => i < tool.printed ? petalMask(f.length) : 0) };
  if (tool.mode === 'array') return { axis: null, bands: [] };
  if (tool.mode === 'groups') return { groups: tool.from };
  if (tool.mode === 'jump') return { jumps: [] };
  // 按每份几个来分时，盘数由孩子自己添。开局只给一个空盘。
  if (tool.mode === 'share') return { piles: Array('parts' in tool ? tool.parts : 1).fill(0) };
  if (tool.mode === 'ride') return { gathered: false, cars: [[]] };
  if (tool.mode === 'rows') return { rows: [] };
  if (tool.mode === 'slide') return { shift: 0 };
  const { x, y } = cutParts(tool);
  return { x, y, turns: 0 };
}

/** 原图上一笔从空处开始就添圈，从有圈处开始就擦掉。经过已有的圈时不打乱先后。 */
export function markStroke(marks: number[], indices: number[]): number[] {
  const result = new Set(marks), erase = result.has(indices[0]);
  for (const i of indices) {
    if (erase) result.delete(i);
    else result.add(i);
  }
  return [...result];
}

/** 只从已上车的座次反推各舱还有几人。一起下车只是换了等候的位置。 */
export function rideLeft(tool: Extract<BookMathTool, { mode: 'ride' }>, pose: Extract<BookGridPose, { cars: number[][] }>): number[] {
  const left = Array<number>(tool.cabins).fill(tool.each);
  for (const car of pose.cars) for (const cabin of car) left[cabin]--;
  return left;
}

/** 原图四周各留一格，可以移过头再退回。长条转起来需要在另一个方向也留够地方。 */
export function gridFrame(tool: BookGridTool) {
  const parts = tool.mode === 'stair' && cutParts(tool);
  const side = parts ? Math.max(parts.width, parts.height) : 0;
  return { cols: 2 + Math.max(side, ...tool.rows.map(([x, n]) => x + n)), rows: 2 + Math.max(side, tool.rows.length) };
}

export function slideLimits(tool: Extract<BookGridTool, { mode: 'slide' }>) {
  const [x, n] = tool.rows[tool.moving[0]];
  return { min: -1 - x, max: gridFrame(tool).cols - 1 - n - x };
}

/** 平移排齐后，拿原图少一格来比较。新图和点到的排分开，题面、交图和老师所见一致。 */
export function gridChallenge(tool: BookMathTool, pose: BookGridPose): Extract<BookGridTool, { mode: 'rows' }> | undefined {
  if (tool.mode !== 'slide' || !('shift' in pose) || !pose.shift || tool.rows.length < 3) return;
  const [x, n] = tool.rows[0], left = x + (tool.moving.includes(0) ? pose.shift : 0);
  if (n < 2 || !tool.rows.every(([a, b], i) => b === n && a + (tool.moving.includes(i) ? pose.shift : 0) === left)) return;
  return { mode: 'rows', rows: tool.rows.map(([a, b], i) => [a, i === 2 ? b - 1 : b]) };
}

export function cutLimits(pose: BookCutPose, tool: CutTool) {
  const { cols, rows } = gridFrame(tool), { width, height } = cutParts(tool);
  return { minX: -1, minY: -1, maxX: cols - 1 - (pose.turns % 2 ? height : width), maxY: rows - 1 - (pose.turns % 2 ? width : height) };
}

export function cutTiles(pose: BookCutPose, tool: CutTool) {
  const { fixed, moving: loose, x, y, width, height } = cutParts(tool);
  const moving = loose.map(([a, b]): Tile => {
    let dx = a - x, dy = b - y;
    for (let n = 0; n < pose.turns; n++) [dx, dy] = [dy, (n % 2 ? height : width) - 1 - dx];
    return [pose.x + dx, pose.y + dy];
  });
  const occupied = new Set(fixed.map(t => t.join()));
  const overlap = moving.filter(t => occupied.has(t.join()));
  return { fixed, moving, overlap, width: pose.turns % 2 ? height : width, height: pose.turns % 2 ? width : height };
}
